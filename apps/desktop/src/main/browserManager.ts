import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  Menu,
  nativeImage,
  nativeTheme,
  Notification,
  shell,
  session,
  WebContents,
  WebContentsView,
} from 'electron';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  buildSearchUrl,
  cleanTrackingUrl,
  getEngineTemplate,
  matchExactAddressCommand,
  normalizeReachableUrl,
  parseInternalUrl,
  prettyHost,
  resolveUrlFromInput,
  SEARCH_ENGINES,
  isSendableForSuggestions,
  KNOWN_SITES,
  matchNearAddressCommands,
} from '../shared/address';
import {
  ClearHistoryOptions,
  ClearHistoryResult,
  HistoryClearRange,
  AppSharedSnapshot,
  ArchivedTab,
  BookmarkNode,
  BrowserStateSnapshot,
  HistoryEntry,
  InternalPageKind,
  PermissionEntry,
  PinFolder,
  Preferences,
  Profile,
  SearchHistoryEntry,
  SidePanelState,
  Space,
  SuggestionItem,
  TabGroup,
  TabRecord,
  TabSplit,
  VeilRule,
} from '../shared/types';
import { pruneHistoryDatabases } from '../shared/history';
import { downloadsManager } from './downloadsManager';
import { extensionsManager } from './extensionsManager';
import { exportBookmarksHtml } from './importer';
import {
  buildCurtainPickerScript,
  buildDuskScript,
  buildReaderActivationScript,
} from './pageScripts';
import { shieldEngine } from './shield';
import {
  FIRST_SPACE_ID,
  PERSONAL_PROFILE_ID,
  SavedWindowSession,
  store,
} from './store';
import { vault } from './vault';

interface StageBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  sidePanel?: { x: number; y: number; width: number; height: number } | null;
  peek?: { x: number; y: number; width: number; height: number } | null;
  overlayBlocking: boolean;
}

interface ManagedWindow {
  id: number;
  win: BrowserWindow;
  profileId: string;
  spaceId: string;
  folded: boolean;
  tabs: TabRecord[];
  activeTabId: string | null;
  tabGroups: TabGroup[];
  pinFolders: PinFolder[];
  splits: TabSplit[];
  sidePanel: SidePanelState;
  peekTab: TabRecord | null;
  peekFromTabId: string | null;
  closedTabs: { tab: TabRecord; index: number }[];
  findState: {
    open: boolean;
    needle: string;
    matchCase: boolean;
    wholeWords: boolean;
    result: { activeMatchOrdinal: number; matches: number; finalUpdate: boolean } | null;
  };
  hoveredLink: string;
  views: Map<string, WebContentsView>;
  sidePanelView: WebContentsView | null;
  peekView: WebContentsView | null;
  lastBounds: StageBounds | null;
  findWin: BrowserWindow | null;
  isPopup?: boolean;
  isLittle?: boolean;
}

class BrowserManager {
  private prefs!: Preferences;
  private profiles: Profile[] = [];
  private spaces: Space[] = [];
  private bookmarksByProfile = new Map<string, BookmarkNode[]>();
  private history: HistoryEntry[] = [];
  private searchHistory: SearchHistoryEntry[] = [];
  private archive: ArchivedTab[] = [];
  private veilsByHost: Record<string, VeilRule[]> = {};
  private duskOverrides: Record<string, boolean> = {};
  private duskPaused = false;
  private permissions: PermissionEntry[] = [];

  private windows = new Map<number, ManagedWindow>();
  private webContentsToWindow = new Map<number, { winId: number; tabId: string; role: 'tab' | 'peek' | 'sidepanel' }>();
  private floatWindow: { win: BrowserWindow; sourceWinId: number; tabId: string; view: WebContentsView } | null = null;
  private isDev = !app.isPackaged;
  private sessionSaveTimer: NodeJS.Timeout | null = null;
  private sleepTimer: NodeJS.Timeout | null = null;
  private initialized = false;

  private get rendererUrl(): string {
    return process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
  }

  private get chromePreloadPath(): string {
    return path.join(__dirname, '..', 'preload', 'chromePreload.js');
  }

  private get webPreloadPath(): string {
    return path.join(__dirname, '..', 'preload', 'webPreload.js');
  }

  init() {
    if (this.initialized) return;
    this.initialized = true;

    this.prefs = store.loadPreferences();
    this.profiles = store.loadProfiles();
    this.spaces = store.loadSpaces();
    for (const p of this.profiles) {
      this.bookmarksByProfile.set(p.id, store.loadBookmarks(p.id));
    }
    this.history = store.loadHistory();
    this.searchHistory = store.loadSearchHistory();
    this.archive = store.loadArchive();
    this.veilsByHost = store.loadVeils();
    this.duskOverrides = store.loadDuskOverrides();
    this.permissions = store.loadPermissions();

    shieldEngine.init(this.prefs.shieldEnabled);
    extensionsManager.init();
    downloadsManager.init(
      () => this.broadcastShared(),
      (wcId) => {
        const meta = this.webContentsToWindow.get(wcId);
        if (!meta) {
          return {
            folder: this.prefs.downloadsFolder || app.getPath('downloads'),
            ask: this.prefs.askWhereToSave,
            shy: false,
          };
        }
        const mw = this.windows.get(meta.winId);
        const tab = mw?.tabs.find((t) => t.id === meta.tabId);
        const space = this.spaces.find((s) => s.id === mw?.spaceId);
        return {
          folder: space?.downloadsFolder || this.prefs.downloadsFolder || app.getPath('downloads'),
          ask: this.prefs.askWhereToSave,
          shy: Boolean(tab?.shy),
        };
      }
    );

    this.applyLookTheme();
    nativeTheme.on('updated', () => {
      if (this.prefs.look === 'system') {
        this.broadcastAllWindows();
        this.refreshDuskInAllTabs();
      }
    });

    // Restore saved session or create fresh window
    const saved = this.prefs.startFresh ? [] : store.loadSession();
    if (saved.length > 0) {
      for (const s of saved) {
        this.createWindow(s);
      }
    } else {
      this.createWindow();
    }

    this.sleepTimer = setInterval(() => this.checkIdleAndArchive(), 60_000);
  }

  shutdown() {
    if (this.sleepTimer) clearInterval(this.sleepTimer);
    if (this.sessionSaveTimer) clearTimeout(this.sessionSaveTimer);
    this.saveSessionNow();
  }

  private applyLookTheme() {
    nativeTheme.themeSource = this.prefs.look;
  }

  effectiveDark(): boolean {
    if (this.prefs.look === 'dark') return true;
    if (this.prefs.look === 'light') return false;
    return nativeTheme.shouldUseDarkColors;
  }

  private getSessionFor(profileId: string, spaceId: string, shy: boolean, tabId?: string): Electron.Session {
    let partition: string;
    if (shy) {
      partition = `evori-private-${tabId || crypto.randomUUID()}`;
    } else {
      const space = this.spaces.find((s) => s.id === spaceId);
      if (space && !space.sharesSignIns) {
        partition = `persist:evori-space-${space.id}`;
      } else {
        partition =
          profileId === PERSONAL_PROFILE_ID
            ? 'persist:evori-profile-personal'
            : `persist:evori-profile-${profileId}`;
      }
    }

    const sess = session.fromPartition(partition);
    shieldEngine.attachSession(sess);
    downloadsManager.attachSession(sess);
    if (!shy) {
      void extensionsManager.attachSession(sess);
    }

    // Permission handler
    sess.setPermissionRequestHandler((wc, permission, callback, details) => {
      const meta = this.webContentsToWindow.get(wc.id);
      const mw = meta ? this.windows.get(meta.winId) : undefined;
      const tab = mw?.tabs.find((t) => t.id === meta?.tabId);
      if (tab?.shy && permission === 'notifications') {
        callback(false);
        return;
      }
      if (permission === 'notifications' && !this.prefs.siteNotifications) {
        callback(false);
        return;
      }
      let origin = '';
      try {
        origin = new URL(details.requestingUrl || wc.getURL()).origin;
      } catch {
        origin = '';
      }
      if (!origin) {
        callback(false);
        return;
      }
      const saved = this.permissions.find(
        (p) => p.origin === origin && p.permission === permission
      );
      if (saved) {
        callback(saved.allowed);
        return;
      }
      // Ask cleanly via native dialog on main thread
      if (mw && !mw.win.isDestroyed()) {
        const host = (() => {
          try {
            return new URL(origin).hostname;
          } catch {
            return origin;
          }
        })();
        const answer = dialog.showMessageBoxSync(mw.win, {
          type: 'question',
          buttons: ['Allow', 'Block'],
          defaultId: 1,
          cancelId: 1,
          title: 'Site Permission',
          message: `${host} wants to use ${permission}`,
          noLink: true,
        });
        const allowed = answer === 0;
        this.setPermission(origin, permission, allowed);
        callback(allowed);
      } else {
        callback(false);
      }
    });

    return sess;
  }

  createWindow(saved?: SavedWindowSession, overrideOpts?: { profileId?: string; spaceId?: string; initialUrl?: string }): BrowserWindow {
    const profileId = overrideOpts?.profileId || saved?.profileId || PERSONAL_PROFILE_ID;
    const profile = this.profiles.find((p) => p.id === profileId) || this.profiles[0];
    const spaceId =
      overrideOpts?.spaceId ||
      saved?.spaceId ||
      profile.homeSpaceId ||
      FIRST_SPACE_ID;

    const bounds = saved?.bounds;
    const icoCandidates = [
      path.join(process.resourcesPath || '', 'icon.ico'),
      path.join(__dirname, '..', '..', 'build', 'icon.ico'),
    ];
    const pngCandidates = [
      path.join(process.resourcesPath || '', 'icon.png'),
      path.join(__dirname, '..', '..', 'build', 'icon.png'),
    ];
    const resolvedIcoPath = icoCandidates.find((p) => p && fs.existsSync(p)) || '';
    const resolvedPngPath = pngCandidates.find((p) => p && fs.existsSync(p)) || '';
    const appIcon = resolvedPngPath
      ? nativeImage.createFromPath(resolvedPngPath)
      : resolvedIcoPath
      ? nativeImage.createFromPath(resolvedIcoPath)
      : undefined;
    const win = new BrowserWindow({
      width: bounds?.width || 1180,
      height: bounds?.height || 780,
      x: bounds?.x,
      y: bounds?.y,
      minWidth: 640,
      minHeight: 420,
      frame: false,
      titleBarStyle: 'hidden',
      backgroundColor: this.effectiveDark() ? '#1c1c1c' : '#ffffff',
      show: false,
      icon: resolvedIcoPath || (appIcon && !appIcon.isEmpty() ? appIcon : undefined),
      webPreferences: {
        preload: this.chromePreloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    if (process.platform === 'win32') {
      if (resolvedIcoPath) {
        win.setIcon(resolvedIcoPath);
        win.setAppDetails({
          appId: 'com.evori.app',
          appIconPath: resolvedIcoPath,
          relaunchDisplayName: 'Evori',
        });
      } else if (appIcon && !appIcon.isEmpty()) {
        win.setIcon(appIcon);
      }
    }

    if (bounds?.maximized) {
      win.maximize();
    }

    const tabs: TabRecord[] =
      saved?.tabs && saved.tabs.length > 0
        ? saved.tabs.map((t) => ({
            ...t,
            loading: false,
            asleep: !t.isBlank && !t.internalPage,
            audible: false,
            playing: false,
            floatingVideo: false,
            readerActive: false,
          }))
        : [this.makeBlankTab(spaceId)];

    if (overrideOpts?.initialUrl) {
      const tab = this.makeBlankTab(spaceId);
      const internal = parseInternalUrl(overrideOpts.initialUrl);
      if (internal) {
        tab.internalPage = internal;
        tab.url = overrideOpts.initialUrl;
        tab.isBlank = false;
        tab.title = prettyHost(overrideOpts.initialUrl);
      } else {
        tab.url = overrideOpts.initialUrl;
        tab.isBlank = false;
        tab.title = prettyHost(overrideOpts.initialUrl);
      }
      tabs.splice(0, tabs.length, tab);
    }

    const activeTabId =
      saved?.activeTabId && tabs.some((t) => t.id === saved.activeTabId)
        ? saved.activeTabId
        : tabs[0]?.id || null;

    const mw: ManagedWindow = {
      id: win.id,
      win,
      profileId: profile.id,
      spaceId,
      folded: Boolean(saved?.folded),
      tabs,
      activeTabId,
      tabGroups: saved?.tabGroups || [],
      pinFolders: saved?.pinFolders || [],
      splits: saved?.splits || [],
      sidePanel: { shown: false, kind: 'site' },
      peekTab: null,
      peekFromTabId: null,
      closedTabs: [],
      findState: {
        open: false,
        needle: '',
        matchCase: false,
        wholeWords: false,
        result: null,
      },
      hoveredLink: '',
      views: new Map(),
      sidePanelView: null,
      peekView: null,
      lastBounds: null,
      findWin: null,
    };

    this.windows.set(win.id, mw);

    win.once('ready-to-show', () => {
      if (!process.env.EVORI_HEADLESS) {
        win.show();
      }
    });

    const loadChrome = async () => {
      if (this.isDev && process.env.VITE_DEV_SERVER_URL) {
        await win.loadURL(this.rendererUrl);
      } else {
        const indexFile = path.join(__dirname, '..', '..', 'dist', 'index.html');
        if (fs.existsSync(indexFile)) {
          await win.loadFile(indexFile);
        } else {
          await win.loadURL(this.rendererUrl);
        }
      }
    };
    void loadChrome();

    win.on('maximize', () => this.broadcastWindow(mw.id));
    win.on('unmaximize', () => this.broadcastWindow(mw.id));
    win.on('enter-full-screen', () => {
      this.broadcastWindow(mw.id);
      this.relayoutWindow(mw);
    });
    win.on('leave-full-screen', () => {
      this.broadcastWindow(mw.id);
      this.relayoutWindow(mw);
    });
    win.on('focus', () => this.broadcastWindow(mw.id));
    win.on('blur', () => this.broadcastWindow(mw.id));
    win.on('move', () => {
      this.positionFindBar(mw);
      this.scheduleSaveSession();
    });
    win.on('resize', () => {
      this.positionFindBar(mw);
      this.scheduleSaveSession();
    });

    win.on('closed', () => {
      this.saveSessionNow();
      if (mw.findWin && !mw.findWin.isDestroyed()) mw.findWin.close();
      for (const view of mw.views.values()) {
        this.destroyView(view);
      }
      if (mw.sidePanelView) this.destroyView(mw.sidePanelView);
      if (mw.peekView) this.destroyView(mw.peekView);
      this.windows.delete(mw.id);
    });

    // Global keyboard shortcuts inside the chrome window
    win.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return;
      if (this.handleGlobalShortcut(mw, input)) {
        event.preventDefault();
      }
    });

    // If active tab has a URL, wake it immediately
    const active = mw.tabs.find((t) => t.id === mw.activeTabId);
    if (active && !active.isBlank && !active.internalPage && active.url) {
      this.wakeTab(mw, active);
    }

    this.scheduleSaveSession();
    return win;
  }

  private destroyView(view: WebContentsView) {
    try {
      this.webContentsToWindow.delete(view.webContents.id);
      (view.webContents as unknown as { close?: () => void }).close?.();
    } catch {
      // ignore
    }
  }

  private makeBlankTab(spaceId: string, shy = false): TabRecord {
    return {
      id: crypto.randomUUID(),
      title: '',
      url: '',
      isBlank: true,
      shy,
      spaceId,
      loading: false,
      canGoBack: false,
      canGoForward: false,
      audible: false,
      muted: false,
      playing: false,
      asleep: false,
      keepAwake: false,
      zoom: 1,
      readerActive: false,
      floatingVideo: false,
      lastActiveAt: Date.now(),
      unread: false,
      securityState: 'internal',
    };
  }

  getWindowSnapshot(winId: number): BrowserStateSnapshot | null {
    const mw = this.windows.get(winId);
    if (!mw || mw.win.isDestroyed()) return null;
    return {
      windowId: mw.id,
      profileId: mw.profileId,
      spaceId: mw.spaceId,
      activeTabId: mw.activeTabId,
      tabs: mw.tabs,
      tabGroups: mw.tabGroups.filter((g) => g.spaceId === mw.spaceId),
      pinFolders: mw.pinFolders.filter((f) => f.spaceId === mw.spaceId),
      splits: mw.splits.filter((s) => s.spaceId === mw.spaceId),
      folded: mw.folded,
      sidePanel: mw.sidePanel,
      peekTab: mw.peekTab,
      isMaximized: mw.win.isMaximized(),
      isFullScreen: mw.win.isFullScreen(),
      isFocused: mw.win.isFocused(),
      canReopenCount: mw.closedTabs.length,
      findState: mw.findState,
      hoveredLink: mw.hoveredLink,
      effectiveDark: this.effectiveDark(),
      isPopup: mw.isPopup,
      isLittle: mw.isLittle,
    };
  }

  getSharedSnapshot(): AppSharedSnapshot {
    const bookmarks: Record<string, BookmarkNode[]> = {};
    for (const [k, v] of this.bookmarksByProfile.entries()) {
      bookmarks[k] = v;
    }
    return {
      prefs: this.prefs,
      profiles: this.profiles,
      spaces: this.spaces,
      bookmarks,
      history: this.history,
      searchHistory: this.searchHistory,
      downloads: downloadsManager.list(),
      archive: this.archive,
      shieldPausedHosts: shieldEngine.getPausedHosts(),
      duskSiteOverrides: this.duskOverrides,
      duskPaused: this.duskPaused,
      veilsByHost: this.veilsByHost,
      customFilters: shieldEngine.getCustomLists(),
      extensions: extensionsManager.list(),
      credentials: vault.listPublic(),
      permissions: this.permissions,
      version: app.getVersion() || '1.0.0',
      userDataPath: store.folder,
      isDefaultBrowser: app.isDefaultProtocolClient('http'),
    };
  }

  broadcastWindow(winId: number) {
    const mw = this.windows.get(winId);
    if (!mw || mw.win.isDestroyed()) return;
    const snap = this.getWindowSnapshot(winId);
    if (snap) {
      mw.win.webContents.send('evori:window-state', snap);
    }
  }

  broadcastAllWindows() {
    for (const winId of this.windows.keys()) {
      this.broadcastWindow(winId);
    }
  }

  broadcastShared() {
    const snap = this.getSharedSnapshot();
    for (const mw of this.windows.values()) {
      if (!mw.win.isDestroyed()) {
        mw.win.webContents.send('evori:shared-state', snap);
      }
    }
  }

  private sendUiAction(mw: ManagedWindow, type: string, payload?: unknown) {
    if (!mw.win.isDestroyed()) {
      mw.win.webContents.send('evori:ui-action', { type, payload });
    }
  }

  // Handle Windows keyboard shortcuts cleanly even when a WebContentsView has focus
  private handleGlobalShortcut(mw: ManagedWindow, input: Electron.Input): boolean {
    const ctrl = input.control;
    const shift = input.shift;
    const alt = input.alt;
    const key = input.key.toLowerCase();

    if (key === 'f11') {
      mw.win.setFullScreen(!mw.win.isFullScreen());
      return true;
    }
    if (key === 'f12' || (ctrl && shift && key === 'i')) {
      if (mw.activeTabId) this.openDevTools(mw.id, mw.activeTabId);
      return true;
    }
    if (key === 'f5' && !ctrl) {
      if (mw.activeTabId) this.reloadTab(mw.id, mw.activeTabId, shift);
      return true;
    }
    if (key === 'escape') {
      if (mw.findState.open) {
        this.stopFind(mw.id);
        return true;
      }
      if (mw.peekTab) {
        this.closePeek(mw.id);
        return true;
      }
      this.sendUiAction(mw, 'escape');
      return false;
    }

    // Ctrl+Tab / Ctrl+Shift+Tab -> Tab Switcher
    if (ctrl && !alt && key === 'tab') {
      this.sendUiAction(mw, 'tab-switcher-step', { reverse: shift });
      return true;
    }

    if (alt && !ctrl && !shift && key === 'arrowleft') {
      if (mw.activeTabId) this.goBack(mw.id, mw.activeTabId);
      return true;
    }
    if (alt && !ctrl && !shift && key === 'arrowright') {
      if (mw.activeTabId) this.goForward(mw.id, mw.activeTabId);
      return true;
    }

    if (!ctrl) return false;

    // Ctrl+1..9 -> Tabs or Spaces
    if (/^[1-9]$/.test(key) && !alt && !shift) {
      const idx = Number(key) - 1;
      if (this.prefs.usesSpaces && this.prefs.spacesOnCtrlNumbers) {
        const profileSpaces = this.spaces.filter((s) => s.profileId === mw.profileId);
        if (profileSpaces[idx]) this.selectSpace(mw.id, profileSpaces[idx].id);
      } else {
        const visible = mw.tabs.filter((t) => t.spaceId === mw.spaceId);
        const target = idx === 8 ? visible[visible.length - 1] : visible[idx];
        if (target) this.selectTab(mw.id, target.id);
      }
      return true;
    }

    // Ctrl+Alt+1..9 -> Spaces (when Ctrl+1..9 is tabs)
    if (/^[1-9]$/.test(key) && alt && !shift && this.prefs.usesSpaces) {
      const idx = Number(key) - 1;
      const profileSpaces = this.spaces.filter((s) => s.profileId === mw.profileId);
      if (profileSpaces[idx]) this.selectSpace(mw.id, profileSpaces[idx].id);
      return true;
    }

    if (!alt && !shift) {
      switch (key) {
        case 'l':
          this.sendUiAction(mw, 'focus-omnibox');
          return true;
        case 'k':
          this.sendUiAction(mw, 'focus-tab-search');
          return true;
        case 't':
          this.newTab(mw.id, { foreground: true });
          return true;
        case 'n':
          this.createWindow({
            id: crypto.randomUUID(),
            profileId: mw.profileId,
            spaceId: mw.spaceId,
            folded: mw.folded,
            tabs: [],
            activeTabId: null,
            tabGroups: [],
            pinFolders: [],
            splits: [],
          });
          return true;
        case 'w':
          if (mw.activeTabId) this.closeTab(mw.id, mw.activeTabId);
          return true;
        case 'r':
          if (mw.activeTabId) this.reloadTab(mw.id, mw.activeTabId, false);
          return true;
        case 'f':
          this.sendUiAction(mw, 'open-find');
          return true;
        case 'd':
          if (mw.activeTabId) this.duplicateTab(mw.id, mw.activeTabId);
          return true;
        case 's':
          this.toggleFold(mw.id);
          return true;
        case 'h':
        case 'y':
          this.openInternalPage(mw.id, 'history');
          return true;
        case ',':
          this.openInternalPage(mw.id, 'settings');
          return true;
        case '[':
          if (mw.activeTabId) this.goBack(mw.id, mw.activeTabId);
          return true;
        case ']':
          if (mw.activeTabId) this.goForward(mw.id, mw.activeTabId);
          return true;
        case '=':
        case '+':
          if (mw.activeTabId) {
            const t = mw.tabs.find((x) => x.id === mw.activeTabId);
            if (t) this.setTabZoom(mw.id, t.id, Math.min(3, Number((t.zoom + 0.1).toFixed(2))));
          }
          return true;
        case '-':
          if (mw.activeTabId) {
            const t = mw.tabs.find((x) => x.id === mw.activeTabId);
            if (t) this.setTabZoom(mw.id, t.id, Math.max(0.3, Number((t.zoom - 0.1).toFixed(2))));
          }
          return true;
        case '0':
          if (mw.activeTabId) this.setTabZoom(mw.id, mw.activeTabId, 1);
          return true;
      }
    }

    if (shift && !alt) {
      switch (key) {
        case 'n':
          this.newTab(mw.id, { foreground: true, shy: true });
          return true;
        case 't':
          this.reopenClosedTab(mw.id);
          return true;
        case 's':
          this.updatePreferences({ sidebar: !this.prefs.sidebar });
          return true;
        case 'b':
          if (mw.activeTabId) this.toggleBookmarkForTab(mw.id, mw.activeTabId);
          return true;
        case 'o':
          this.openInternalPage(mw.id, 'bookmarks');
          return true;
        case 'j':
          if (this.prefs.openDownloads === 'panel') {
            this.openSidePanel(mw.id, { kind: 'downloads', title: 'Downloads' });
          } else if (this.prefs.openDownloads === 'popover') {
            this.sendUiAction(mw, 'toggle-downloads-popover');
          } else {
            this.openInternalPage(mw.id, 'downloads');
          }
          return true;
        case 'r':
          if (mw.activeTabId) this.toggleReaderMode(mw.id, mw.activeTabId);
          return true;
        case 'h':
          if (mw.activeTabId) this.startCurtainPicker(mw.id, mw.activeTabId);
          return true;
        case 'p':
          if (mw.activeTabId) this.toggleFloatingVideo(mw.id, mw.activeTabId);
          return true;
        case 'd': {
          const t = mw.tabs.find((x) => x.id === mw.activeTabId);
          if (t && t.url) {
            try {
              const host = new URL(t.url).hostname.replace(/^www\./, '');
              const cur = this.duskOverrides[host] ?? true;
              this.toggleDuskSite(host, !cur);
            } catch {
              // ignore
            }
          }
          return true;
        }
        case 'c': {
          const t = mw.tabs.find((x) => x.id === mw.activeTabId);
          if (t && t.url) {
            clipboard.writeText(cleanTrackingUrl(t.url));
            this.sendUiAction(mw, 'toast', 'Clean address copied');
          }
          return true;
        }
        case 'v': {
          const clip = clipboard.readText().trim();
          if (clip && mw.activeTabId) {
            void this.navigateTab(mw.id, mw.activeTabId, clip);
          }
          return true;
        }
        case '[':
        case 'pageup':
          this.stepTab(mw, -1);
          return true;
        case ']':
        case 'pagedown':
          this.stepTab(mw, 1);
          return true;
      }
    }

    if (alt && !shift) {
      if (key === 'l') {
        this.openInternalPage(mw.id, 'passwords');
        return true;
      }
      if (key === 'n' && mw.activeTabId) {
        this.splitTab(mw.id, mw.activeTabId);
        return true;
      }
      if (key === 'r' && mw.activeTabId) {
        this.reloadTab(mw.id, mw.activeTabId, true);
        return true;
      }
      if (key === 'arrowleft' || key === 'arrowright') {
        this.stepSplitPane(mw, key === 'arrowright' ? 1 : -1);
        return true;
      }
    }

    return false;
  }

  private stepTab(mw: ManagedWindow, delta: number) {
    const visible = mw.tabs.filter((t) => t.spaceId === mw.spaceId);
    if (visible.length < 2) return;
    const idx = visible.findIndex((t) => t.id === mw.activeTabId);
    const next = (idx + delta + visible.length) % visible.length;
    this.selectTab(mw.id, visible[next].id);
  }

  private stepSplitPane(mw: ManagedWindow, delta: number) {
    if (!mw.activeTabId) return;
    const split = mw.splits.find((s) => s.spaceId === mw.spaceId && s.tabs.includes(mw.activeTabId!));
    if (!split || split.tabs.length < 2) return;
    const idx = split.tabs.indexOf(mw.activeTabId);
    const next = (idx + delta + split.tabs.length) % split.tabs.length;
    this.focusSplitPane(mw.id, split.tabs[next]);
  }

  // Create or return WebContentsView for a tab
  private ensureTabView(mw: ManagedWindow, tab: TabRecord): WebContentsView {
    const existing = mw.views.get(tab.id);
    if (existing) return existing;

    const sess = this.getSessionFor(mw.profileId, tab.spaceId, tab.shy, tab.id);
    const view = new WebContentsView({
      webPreferences: {
        session: sess,
        preload: this.webPreloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        plugins: true,
      },
    });
    view.setBackgroundColor(this.effectiveDark() ? '#1c1c1c' : '#ffffff');
    mw.views.set(tab.id, view);
    this.webContentsToWindow.set(view.webContents.id, {
      winId: mw.id,
      tabId: tab.id,
      role: 'tab',
    });

    this.wireWebContents(mw, tab.id, view.webContents, 'tab');
    mw.win.contentView.addChildView(view);
    return view;
  }

  private wireWebContents(
    mw: ManagedWindow,
    tabId: string,
    wc: WebContents,
    role: 'tab' | 'peek' | 'sidepanel'
  ) {
    wc.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return;
      if (this.handleGlobalShortcut(mw, input)) {
        event.preventDefault();
      }
    });

    wc.setWindowOpenHandler(({ url, disposition }) => {
      if (!url || url === 'about:blank') return { action: 'deny' };
      if (disposition === 'new-window' && this.prefs.popupWindows) {
        this.openPopupWindow(mw, url);
        return { action: 'deny' };
      }
      const fg = disposition === 'foreground-tab' || disposition === 'new-window';
      void this.newTab(mw.id, { url, foreground: fg });
      return { action: 'deny' };
    });

    const getTab = (): TabRecord | undefined => {
      if (role === 'peek') return mw.peekTab ?? undefined;
      return mw.tabs.find((t) => t.id === tabId);
    };

    wc.on('did-start-loading', () => {
      const tab = getTab();
      if (!tab) return;
      tab.loading = true;
      tab.readerActive = false;
      shieldEngine.resetBlockedCount(wc.id);
      this.broadcastWindow(mw.id);
    });

    wc.on('did-stop-loading', () => {
      const tab = getTab();
      if (!tab) return;
      tab.loading = false;
      tab.canGoBack = wc.navigationHistory.canGoBack();
      tab.canGoForward = wc.navigationHistory.canGoForward();
      void this.injectPageEnhancements(tab, wc);
      this.broadcastWindow(mw.id);
    });

    wc.on('did-navigate', (_ev, navUrl) => {
      const tab = getTab();
      if (!tab) return;
      tab.url = navUrl;
      tab.isBlank = false;
      tab.asleep = false;
      tab.canGoBack = wc.navigationHistory.canGoBack();
      tab.canGoForward = wc.navigationHistory.canGoForward();
      tab.securityState = navUrl.startsWith('https://')
        ? 'secure'
        : navUrl.startsWith('http://')
        ? 'insecure'
        : 'internal';
      if (!tab.shy && /^https?:\/\//i.test(navUrl)) {
        this.recordHistory(mw.profileId, navUrl, tab.title || prettyHost(navUrl), tab.favicon);
      }
      this.broadcastWindow(mw.id);
      this.scheduleSaveSession();
    });

    wc.on('did-navigate-in-page', (_ev, navUrl) => {
      const tab = getTab();
      if (!tab) return;
      tab.url = navUrl;
      tab.canGoBack = wc.navigationHistory.canGoBack();
      tab.canGoForward = wc.navigationHistory.canGoForward();
      this.broadcastWindow(mw.id);
      this.scheduleSaveSession();
    });

    wc.on('page-title-updated', (_ev, title) => {
      const tab = getTab();
      if (!tab) return;
      tab.title = title;
      if (!tab.shy && tab.url && /^https?:\/\//i.test(tab.url)) {
        this.recordHistory(mw.profileId, tab.url, title, tab.favicon);
      }
      this.broadcastWindow(mw.id);
      this.scheduleSaveSession();
    });

    wc.on('page-favicon-updated', (_ev, favicons) => {
      const tab = getTab();
      if (!tab || !favicons || favicons.length === 0) return;
      tab.favicon = favicons[0];
      if (!tab.shy && tab.url) {
        const entry = this.history.find((h) => h.url === tab.url && h.profileId === mw.profileId);
        if (entry) {
          entry.favicon = favicons[0];
          store.saveHistory(this.history);
        }
      }
      this.broadcastWindow(mw.id);
      this.scheduleSaveSession();
    });

    wc.on('media-started-playing', () => {
      const tab = getTab();
      if (!tab) return;
      tab.playing = true;
      tab.audible = wc.isCurrentlyAudible();
      this.broadcastWindow(mw.id);
    });

    wc.on('media-paused', () => {
      const tab = getTab();
      if (!tab) return;
      tab.playing = false;
      tab.audible = wc.isCurrentlyAudible();
      this.broadcastWindow(mw.id);
    });

    wc.on('found-in-page', (_ev, result) => {
      if (role !== 'tab' || mw.activeTabId !== tabId) return;
      mw.findState.result = {
        activeMatchOrdinal: result.activeMatchOrdinal,
        matches: result.matches,
        finalUpdate: result.finalUpdate,
      };
      this.broadcastWindow(mw.id);
      if (mw.findWin && !mw.findWin.isDestroyed()) {
        mw.findWin.webContents.send('evori:find-result', mw.findState);
      }
    });

    wc.on('context-menu', (_ev, params) => {
      this.showWebContextMenu(mw, wc, params);
    });
  }

  private async injectPageEnhancements(tab: TabRecord, wc: WebContents) {
    if (!tab.url || !/^https?:\/\//i.test(tab.url)) return;
    let host = '';
    try {
      host = new URL(tab.url).hostname.toLowerCase().replace(/^www\./, '');
    } catch {
      return;
    }

    const shieldCss = shieldEngine.buildCosmeticCss(host);
    const veils = this.veilsByHost[host] || [];
    const curtainCss = shieldEngine.buildCurtainCss(veils);
    const combined = [shieldCss, curtainCss].filter(Boolean).join('\n');
    if (combined) {
      try {
        await wc.insertCSS(combined);
      } catch {
        // ignore
      }
    }

    if (this.prefs.duskEnabled && this.effectiveDark() && !this.duskPaused) {
      const override = this.duskOverrides[host];
      if (override !== false) {
        try {
          await wc.executeJavaScript(buildDuskScript(true));
        } catch {
          // ignore
        }
      }
    }
  }

  private refreshDuskInAllTabs() {
    const dark = this.effectiveDark();
    const shouldApply = this.prefs.duskEnabled && dark && !this.duskPaused;
    for (const mw of this.windows.values()) {
      for (const tab of mw.tabs) {
        const view = mw.views.get(tab.id);
        if (!view) continue;
        let host = '';
        try {
          host = new URL(tab.url).hostname.toLowerCase().replace(/^www\./, '');
        } catch {
          continue;
        }
        const applyForTab = shouldApply && this.duskOverrides[host] !== false;
        void view.webContents.executeJavaScript(buildDuskScript(applyForTab)).catch(() => {});
      }
    }
  }

  private showWebContextMenu(mw: ManagedWindow, wc: WebContents, params: Electron.ContextMenuParams) {
    const template: Electron.MenuItemConstructorOptions[] = [];
    if (params.linkURL) {
      template.push(
        {
          label: 'Open Link in New Tab',
          click: () => void this.newTab(mw.id, { url: params.linkURL, foreground: false }),
        },
        {
          label: 'Peek at Link',
          click: () => this.openPeek(mw.id, params.linkURL),
        },
        {
          label: 'Open Link in Small Window',
          click: () => this.openLittleWindow(mw.profileId, mw.spaceId, params.linkURL),
        },
        {
          label: 'Copy Clean Link',
          click: () => clipboard.writeText(cleanTrackingUrl(params.linkURL)),
        },
        { type: 'separator' }
      );
    }

    if (params.mediaType === 'image' && params.srcURL) {
      template.push(
        {
          label: 'Open Image in New Tab',
          click: () => void this.newTab(mw.id, { url: params.srcURL, foreground: true }),
        },
        {
          label: 'Save Image As…',
          click: () => wc.downloadURL(params.srcURL),
        },
        {
          label: 'Copy Image Address',
          click: () => clipboard.writeText(params.srcURL),
        },
        { type: 'separator' }
      );
    }

    if (params.isEditable) {
      template.push(
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
        { type: 'separator' }
      );
    } else if (params.selectionText) {
      const q = params.selectionText.trim();
      template.push(
        { role: 'copy' },
        {
          label: `Search for “${q.slice(0, 28)}${q.length > 28 ? '…' : ''}”`,
          click: () => {
            const url = buildSearchUrl(q, getEngineTemplate(this.prefs.searchEngine, this.prefs.customSearchUrl));
            void this.newTab(mw.id, { url, foreground: true });
          },
        },
        { type: 'separator' }
      );
    }

    template.push(
      { label: 'Back', enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() },
      { label: 'Forward', enabled: wc.navigationHistory.canGoForward(), click: () => wc.navigationHistory.goForward() },
      { label: 'Reload', click: () => wc.reload() },
      { type: 'separator' },
      {
        label: 'Hide Element on Page…',
        click: () => {
          if (mw.activeTabId) this.startCurtainPicker(mw.id, mw.activeTabId);
        },
      },
      {
        label: 'Reading Mode',
        click: () => {
          if (mw.activeTabId) this.toggleReaderMode(mw.id, mw.activeTabId);
        },
      },
      { type: 'separator' },
      {
        label: 'Inspect Element',
        click: () => wc.inspectElement(params.x, params.y),
      }
    );

    Menu.buildFromTemplate(template).popup({ window: mw.win });
  }

  private openPopupWindow(mw: ManagedWindow, url: string) {
    const popup = new BrowserWindow({
      width: 560,
      height: 680,
      title: 'Evori',
      autoHideMenuBar: true,
      webPreferences: {
        session: this.getSessionFor(mw.profileId, mw.spaceId, false),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    void popup.loadURL(url);
  }

  openLittleWindow(profileId: string, spaceId: string, url: string) {
    const win = this.createWindow(undefined, { profileId, spaceId, initialUrl: url });
    const mw = this.windows.get(win.id);
    if (mw) {
      mw.isLittle = true;
      win.setSize(560, 660);
      this.broadcastWindow(mw.id);
    }
  }

  keepLittleInBrowser(winId: number) {
    const mw = this.windows.get(winId);
    if (!mw || !mw.activeTabId) return;
    const active = mw.tabs.find((t) => t.id === mw.activeTabId);
    if (!active || !active.url) return;
    const targetWin = Array.from(this.windows.values()).find((w) => w.id !== winId && !w.isLittle);
    if (targetWin) {
      void this.newTab(targetWin.id, { url: active.url, foreground: true });
      targetWin.win.focus();
      mw.win.close();
    } else {
      mw.isLittle = false;
      mw.win.setSize(1180, 780);
      this.broadcastWindow(mw.id);
    }
  }

  private wakeTab(mw: ManagedWindow, tab: TabRecord) {
    if (tab.isBlank || tab.internalPage || !tab.url) return;
    const hadView = mw.views.has(tab.id);
    const view = this.ensureTabView(mw, tab);
    if (!hadView || tab.asleep) {
      tab.asleep = false;
      tab.coverDataUrl = undefined;
      void view.webContents.loadURL(tab.url).catch(() => {});
      if (tab.zoom !== 1) view.webContents.setZoomFactor(tab.zoom);
    }
    this.relayoutWindow(mw);
  }

  setStageBounds(winId: number, bounds: StageBounds) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    const prevBlocking = mw.lastBounds?.overlayBlocking ?? false;
    mw.lastBounds = bounds;
    if (bounds.overlayBlocking && !prevBlocking && mw.activeTabId) {
      void this.captureTabCover(mw, mw.activeTabId);
    }
    this.relayoutWindow(mw);
  }

  private async captureTabCover(mw: ManagedWindow, tabId: string) {
    const view = mw.views.get(tabId);
    const tab = mw.tabs.find((t) => t.id === tabId);
    if (!view || !tab) return;
    try {
      const img = await view.webContents.capturePage();
      if (!img.isEmpty()) {
        tab.coverDataUrl = img.resize({ width: 960 }).toDataURL();
        this.broadcastWindow(mw.id);
      }
    } catch {
      // ignore
    }
  }

  private relayoutWindow(mw: ManagedWindow) {
    if (mw.win.isDestroyed() || !mw.lastBounds) return;
    const b = mw.lastBounds;

    // Determine which tabs are visible on stage (either active split or single active tab)
    const activeTab = mw.tabs.find((t) => t.id === mw.activeTabId);
    const activeSplit =
      this.prefs.splitView && mw.activeTabId
        ? mw.splits.find((s) => s.spaceId === mw.spaceId && s.tabs.includes(mw.activeTabId!))
        : undefined;

    const visibleTabIds = activeSplit
      ? activeSplit.tabs
      : activeTab
      ? [activeTab.id]
      : [];

    // Hide all non-visible views first
    for (const [tid, view] of mw.views.entries()) {
      const isFloating =
        this.floatWindow && this.floatWindow.sourceWinId === mw.id && this.floatWindow.tabId === tid;
      if (isFloating) continue;
      if (b.overlayBlocking || !visibleTabIds.includes(tid)) {
        view.setVisible(false);
        view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
      }
    }

    if (!b.overlayBlocking && b.width > 20 && b.height > 20) {
      if (activeSplit && activeSplit.tabs.length > 1) {
        const gap = 8;
        const count = activeSplit.tabs.length;
        const totalGap = gap * (count - 1);
        const availW = Math.max(0, b.width - totalGap);
        let curX = b.x;
        for (let i = 0; i < count; i++) {
          const tid = activeSplit.tabs[i];
          const ratio = activeSplit.ratios[i] ?? 1 / count;
          const paneW = i === count - 1 ? Math.max(0, b.x + b.width - curX) : Math.round(availW * ratio);
          const tab = mw.tabs.find((t) => t.id === tid);
          if (tab && !tab.isBlank && !tab.internalPage && tab.url && !tab.floatingVideo) {
            const view = this.ensureTabView(mw, tab);
            if (tab.asleep) {
              tab.asleep = false;
              void view.webContents.loadURL(tab.url).catch(() => {});
            }
            view.setBounds({ x: curX, y: b.y, width: paneW, height: b.height });
            view.setVisible(true);
          }
          curX += paneW + gap;
        }
      } else if (activeTab && !activeTab.isBlank && !activeTab.internalPage && activeTab.url && !activeTab.floatingVideo) {
        const view = mw.views.get(activeTab.id);
        if (view) {
          view.setBounds({ x: b.x, y: b.y, width: b.width, height: b.height });
          view.setVisible(true);
        }
      }
    }

    // Side panel view
    if (mw.sidePanelView) {
      if (!b.overlayBlocking && mw.sidePanel.shown && mw.sidePanel.kind === 'site' && b.sidePanel && b.sidePanel.width > 20) {
        mw.sidePanelView.setBounds(b.sidePanel);
        mw.sidePanelView.setVisible(true);
      } else {
        mw.sidePanelView.setVisible(false);
        mw.sidePanelView.setBounds({ x: 0, y: 0, width: 0, height: 0 });
      }
    }

    // Peek view
    if (mw.peekView) {
      if (!b.overlayBlocking && mw.peekTab && b.peek && b.peek.width > 20) {
        mw.peekView.setBounds(b.peek);
        mw.peekView.setVisible(true);
      } else {
        mw.peekView.setVisible(false);
        mw.peekView.setBounds({ x: 0, y: 0, width: 0, height: 0 });
      }
    }

    this.positionFindBar(mw);
  }

  private positionFindBar(mw: ManagedWindow) {
    if (!mw.findWin || mw.findWin.isDestroyed() || !mw.lastBounds) return;
    const cb = mw.win.getContentBounds();
    const b = mw.lastBounds;
    const width = 340;
    const height = 46;
    mw.findWin.setBounds({
      x: Math.round(cb.x + b.x + b.width - width - 16),
      y: Math.round(cb.y + b.y + 12),
      width,
      height,
    });
  }

  async newTab(
    winId: number,
    opts?: { url?: string; foreground?: boolean; pinned?: boolean; shy?: boolean; groupId?: string }
  ): Promise<TabRecord | null> {
    const mw = this.windows.get(winId);
    if (!mw) return null;

    const tab = this.makeBlankTab(mw.spaceId, Boolean(opts?.shy));
    if (opts?.pinned) tab.pinned = true;
    if (opts?.groupId) tab.groupId = opts.groupId;

    const spaceTabs = mw.tabs.filter((t) => t.spaceId === mw.spaceId);
    const activeIdx = mw.tabs.findIndex((t) => t.id === mw.activeTabId);

    if (this.prefs.newTabPlace === 'top') {
      const firstUnpinned = mw.tabs.findIndex((t) => t.spaceId === mw.spaceId && !t.pinned);
      const insertAt = firstUnpinned === -1 ? mw.tabs.length : firstUnpinned;
      mw.tabs.splice(insertAt, 0, tab);
    } else if (this.prefs.newTabPlace === 'next' && activeIdx !== -1 && spaceTabs.length > 0) {
      mw.tabs.splice(activeIdx + 1, 0, tab);
    } else {
      mw.tabs.push(tab);
    }

    const fg = opts?.foreground ?? true;
    if (fg) {
      mw.activeTabId = tab.id;
    }

    if (opts?.url) {
      await this.navigateTab(winId, tab.id, opts.url);
    } else {
      this.broadcastWindow(mw.id);
      this.relayoutWindow(mw);
      this.scheduleSaveSession();
    }
    return tab;
  }

  openInternalPage(winId: number, kind: InternalPageKind, detail?: string) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    const url = detail ? `evori://${kind}/${encodeURIComponent(detail)}` : `evori://${kind}`;
    const existing = mw.tabs.find(
      (t) => t.spaceId === mw.spaceId && t.internalPage?.kind === kind
    );
    if (existing) {
      existing.internalPage = { kind, detail };
      existing.url = url;
      existing.title = prettyHost(url);
      mw.activeTabId = existing.id;
      this.broadcastWindow(mw.id);
      this.relayoutWindow(mw);
      return;
    }
    const active = mw.tabs.find((t) => t.id === mw.activeTabId);
    if (active && active.isBlank && !active.pinned) {
      active.isBlank = false;
      active.internalPage = { kind, detail };
      active.url = url;
      active.title = prettyHost(url);
      active.securityState = 'internal';
      this.broadcastWindow(mw.id);
      this.relayoutWindow(mw);
      this.scheduleSaveSession();
      return;
    }
    void this.newTab(winId, { url, foreground: true });
  }

  async navigateTab(winId: number, tabId: string, rawInput: string) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    const tab = mw.tabs.find((t) => t.id === tabId);
    if (!tab) return;

    const input = rawInput.trim();
    if (!input) return;

    // Check exact address bar command if enabled
    if (this.prefs.addressCommands) {
      const cmd = matchExactAddressCommand(input);
      if (cmd) {
        this.executeCommand(winId, cmd.id);
        return;
      }
    }

    // Check site search keyword (e.g. "yt cats")
    const firstSpace = input.indexOf(' ');
    if (firstSpace > 0) {
      const kw = input.slice(0, firstSpace).toLowerCase();
      const rest = input.slice(firstSpace + 1).trim();
      const siteKw = this.prefs.siteKeywords.find((k) => k.keyword.toLowerCase() === kw);
      if (siteKw && rest) {
        const target = buildSearchUrl(rest, siteKw.template);
        if (!tab.shy) {
          this.recordSearchHistory(mw.profileId, rest, target, siteKw.name);
        }
        await this.loadUrlInTab(mw, tab, target);
        return;
      }
    }

    const internal = parseInternalUrl(input);
    if (internal) {
      tab.isBlank = false;
      tab.internalPage = internal;
      tab.url = `evori://${internal.kind}${internal.detail ? '/' + encodeURIComponent(internal.detail) : ''}`;
      tab.title = prettyHost(tab.url);
      tab.securityState = 'internal';
      const oldView = mw.views.get(tab.id);
      if (oldView) {
        mw.win.contentView.removeChildView(oldView);
        this.destroyView(oldView);
        mw.views.delete(tab.id);
      }
      this.broadcastWindow(mw.id);
      this.relayoutWindow(mw);
      this.scheduleSaveSession();
      return;
    }

    let resolved = resolveUrlFromInput(input);
    if (!resolved) {
      resolved = buildSearchUrl(
        input,
        getEngineTemplate(this.prefs.searchEngine, this.prefs.customSearchUrl)
      );
      if (!tab.shy) {
        this.recordSearchHistory(mw.profileId, input, resolved, this.prefs.searchEngine);
      }
    } else {
      resolved = normalizeReachableUrl(resolved);
      if (this.prefs.httpsOnly && resolved.startsWith('http://')) {
        try {
          const u = new URL(resolved);
          if (u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') {
            u.protocol = 'https:';
            resolved = u.toString();
          }
        } catch {
          // ignore
        }
      }
    }

    await this.loadUrlInTab(mw, tab, resolved);
  }

  private async loadUrlInTab(mw: ManagedWindow, tab: TabRecord, url: string) {
    tab.isBlank = false;
    tab.internalPage = undefined;
    tab.url = url;
    tab.title = tab.title || prettyHost(url);
    tab.asleep = false;
    tab.coverDataUrl = undefined;
    tab.lastActiveAt = Date.now();
    tab.securityState = url.startsWith('https://')
      ? 'secure'
      : url.startsWith('http://')
      ? 'insecure'
      : 'internal';

    const view = this.ensureTabView(mw, tab);
    this.broadcastWindow(mw.id);
    this.relayoutWindow(mw);
    this.scheduleSaveSession();
    try {
      await view.webContents.loadURL(url);
    } catch {
      // navigation aborted or failed; did-fail-load handles UI feedback if needed
    }
  }

  selectTab(winId: number, tabId: string) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    const tab = mw.tabs.find((t) => t.id === tabId);
    if (!tab) return;

    if (mw.activeTabId && mw.activeTabId !== tabId) {
      const oldTab = mw.tabs.find((t) => t.id === mw.activeTabId);
      if (oldTab) {
        oldTab.lastActiveAt = Date.now();
        if (this.prefs.autoFloatVideo && oldTab.playing && !oldTab.floatingVideo) {
          this.toggleFloatingVideo(winId, oldTab.id);
        }
      }
    }

    if (tab.spaceId !== mw.spaceId) {
      mw.spaceId = tab.spaceId;
    }

    tab.unread = false;
    tab.lastActiveAt = Date.now();
    mw.activeTabId = tab.id;

    if (tab.asleep && !tab.isBlank && !tab.internalPage && tab.url) {
      this.wakeTab(mw, tab);
    } else {
      this.broadcastWindow(mw.id);
      this.relayoutWindow(mw);
    }
    this.scheduleSaveSession();
  }

  closeTab(winId: number, tabId: string) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    const idx = mw.tabs.findIndex((t) => t.id === tabId);
    if (idx === -1) return;
    const tab = mw.tabs[idx];

    if (tab.pinned) {
      // Closing a pinned tab puts it to sleep / unloads its web view and switches away, matching Search
      const view = mw.views.get(tab.id);
      if (view) {
        mw.win.contentView.removeChildView(view);
        this.destroyView(view);
        mw.views.delete(tab.id);
      }
      tab.asleep = true;
      tab.loading = false;
      tab.playing = false;
      tab.audible = false;
      if (mw.activeTabId === tab.id) {
        const next = mw.tabs.find((t) => t.spaceId === mw.spaceId && t.id !== tab.id);
        if (next) mw.activeTabId = next.id;
      }
      this.broadcastWindow(mw.id);
      this.relayoutWindow(mw);
      return;
    }

    if (!tab.shy && (!tab.isBlank || tab.internalPage)) {
      mw.closedTabs.push({ tab: { ...tab, loading: false }, index: idx });
      if (mw.closedTabs.length > 30) mw.closedTabs.shift();
    }

    // Remove from any split
    for (const s of mw.splits) {
      if (s.tabs.includes(tabId)) {
        s.tabs = s.tabs.filter((id) => id !== tabId);
      }
    }
    mw.splits = mw.splits.filter((s) => s.tabs.length >= 2);

    mw.tabs.splice(idx, 1);
    const view = mw.views.get(tabId);
    if (view) {
      mw.win.contentView.removeChildView(view);
      this.destroyView(view);
      mw.views.delete(tabId);
    }

    const spaceTabs = mw.tabs.filter((t) => t.spaceId === mw.spaceId);
    if (spaceTabs.length === 0) {
      if (this.prefs.leaveNewTabAfterLast) {
        const blank = this.makeBlankTab(mw.spaceId);
        mw.tabs.push(blank);
        mw.activeTabId = blank.id;
      } else {
        mw.win.close();
        return;
      }
    } else if (mw.activeTabId === tabId) {
      const next = spaceTabs[Math.min(idx, spaceTabs.length - 1)] || spaceTabs[0];
      mw.activeTabId = next.id;
      if (next.asleep && !next.isBlank && !next.internalPage) {
        this.wakeTab(mw, next);
      }
    }

    this.broadcastWindow(mw.id);
    this.relayoutWindow(mw);
    this.scheduleSaveSession();
  }

  closeOtherTabs(winId: number, keepTabId: string) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    const toClose = mw.tabs
      .filter((t) => t.spaceId === mw.spaceId && !t.pinned && t.id !== keepTabId)
      .map((t) => t.id);
    for (const id of toClose) {
      this.closeTab(winId, id);
    }
  }

  closeTabsBelow(winId: number, tabId: string) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    const spaceTabs = mw.tabs.filter((t) => t.spaceId === mw.spaceId);
    const idx = spaceTabs.findIndex((t) => t.id === tabId);
    if (idx === -1) return;
    const toClose = spaceTabs
      .slice(idx + 1)
      .filter((t) => !t.pinned)
      .map((t) => t.id);
    for (const id of toClose) {
      this.closeTab(winId, id);
    }
  }

  reopenClosedTab(winId: number) {
    const mw = this.windows.get(winId);
    if (!mw || mw.closedTabs.length === 0) return;
    const popped = mw.closedTabs.pop()!;
    const restored: TabRecord = { ...popped.tab, id: crypto.randomUUID(), spaceId: mw.spaceId };
    mw.tabs.splice(Math.min(popped.index, mw.tabs.length), 0, restored);
    mw.activeTabId = restored.id;
    if (!restored.isBlank && !restored.internalPage && restored.url) {
      this.wakeTab(mw, restored);
    }
    this.broadcastWindow(mw.id);
    this.relayoutWindow(mw);
    this.scheduleSaveSession();
  }

  duplicateTab(winId: number, tabId: string) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    const tab = mw.tabs.find((t) => t.id === tabId);
    if (!tab) return;
    void this.newTab(winId, {
      url: tab.url || undefined,
      foreground: true,
      shy: tab.shy,
      groupId: tab.groupId,
    });
  }

  reloadTab(winId: number, tabId: string, ignoreCache = false) {
    const mw = this.windows.get(winId);
    const tab = mw?.tabs.find((t) => t.id === tabId);
    if (!mw || !tab) return;
    tab.readerActive = false;
    const view = mw.views.get(tabId);
    if (!view) {
      this.wakeTab(mw, tab);
      return;
    }
    if (ignoreCache) view.webContents.reloadIgnoringCache();
    else view.webContents.reload();
  }

  stopTab(winId: number, tabId: string) {
    const mw = this.windows.get(winId);
    const view = mw?.views.get(tabId);
    if (view) view.webContents.stop();
  }

  goBack(winId: number, tabId: string) {
    const mw = this.windows.get(winId);
    const view = mw?.views.get(tabId);
    if (view && view.webContents.navigationHistory.canGoBack()) {
      view.webContents.navigationHistory.goBack();
    }
  }

  goForward(winId: number, tabId: string) {
    const mw = this.windows.get(winId);
    const view = mw?.views.get(tabId);
    if (view && view.webContents.navigationHistory.canGoForward()) {
      view.webContents.navigationHistory.goForward();
    }
  }

  toggleMuteTab(winId: number, tabId: string) {
    const mw = this.windows.get(winId);
    const tab = mw?.tabs.find((t) => t.id === tabId);
    if (!mw || !tab) return;
    tab.muted = !tab.muted;
    const view = mw.views.get(tabId);
    if (view) view.webContents.setAudioMuted(tab.muted);
    this.broadcastWindow(mw.id);
  }

  togglePinTab(winId: number, tabId: string) {
    const mw = this.windows.get(winId);
    const tab = mw?.tabs.find((t) => t.id === tabId);
    if (!mw || !tab) return;
    tab.pinned = !tab.pinned;
    if (tab.pinned) tab.groupId = undefined;
    this.broadcastWindow(mw.id);
    this.scheduleSaveSession();
  }

  renameTab(winId: number, tabId: string, customTitle: string) {
    const mw = this.windows.get(winId);
    const tab = mw?.tabs.find((t) => t.id === tabId);
    if (!mw || !tab) return;
    tab.customTitle = customTitle.trim() || undefined;
    this.broadcastWindow(mw.id);
    this.scheduleSaveSession();
  }

  reorderTab(winId: number, tabId: string, toIndex: number, targetGroupId?: string | null) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    const fromIdx = mw.tabs.findIndex((t) => t.id === tabId);
    if (fromIdx === -1) return;
    const [tab] = mw.tabs.splice(fromIdx, 1);
    if (targetGroupId !== undefined) {
      tab.groupId = targetGroupId || undefined;
    }
    const clamped = Math.max(0, Math.min(toIndex, mw.tabs.length));
    mw.tabs.splice(clamped, 0, tab);
    this.broadcastWindow(mw.id);
    this.scheduleSaveSession();
  }

  setKeepAwake(winId: number, tabId: string, keep: boolean) {
    const mw = this.windows.get(winId);
    const tab = mw?.tabs.find((t) => t.id === tabId);
    if (!mw || !tab) return;
    tab.keepAwake = keep;
    this.broadcastWindow(mw.id);
    this.scheduleSaveSession();
  }

  setTabZoom(winId: number, tabId: string, zoom: number) {
    const mw = this.windows.get(winId);
    const tab = mw?.tabs.find((t) => t.id === tabId);
    if (!mw || !tab) return;
    tab.zoom = Math.max(0.3, Math.min(3, zoom));
    const view = mw.views.get(tabId);
    if (view) view.webContents.setZoomFactor(tab.zoom);
    this.broadcastWindow(mw.id);
  }

  openDevTools(winId: number, tabId: string) {
    const mw = this.windows.get(winId);
    const view = mw?.views.get(tabId);
    if (view) view.webContents.openDevTools({ mode: 'detach' });
  }

  printPage(winId: number, tabId: string) {
    const mw = this.windows.get(winId);
    const view = mw?.views.get(tabId);
    if (view) view.webContents.print();
  }

  async exportPdf(winId: number, tabId: string): Promise<boolean> {
    const mw = this.windows.get(winId);
    const tab = mw?.tabs.find((t) => t.id === tabId);
    const view = mw?.views.get(tabId);
    if (!mw || !tab || !view) return false;
    const res = await dialog.showSaveDialog(mw.win, {
      defaultPath: `${(tab.title || 'page').replace(/[\\/:*?"<>|]/g, '_')}.pdf`,
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (res.canceled || !res.filePath) return false;
    const pdf = await view.webContents.printToPDF({});
    fs.writeFileSync(res.filePath, pdf);
    return true;
  }

  async savePage(winId: number, tabId: string): Promise<boolean> {
    const mw = this.windows.get(winId);
    const tab = mw?.tabs.find((t) => t.id === tabId);
    const view = mw?.views.get(tabId);
    if (!mw || !tab || !view) return false;
    const res = await dialog.showSaveDialog(mw.win, {
      defaultPath: `${(tab.title || 'page').replace(/[\\/:*?"<>|]/g, '_')}.html`,
      filters: [{ name: 'Web Page, Complete', extensions: ['html', 'htm'] }],
    });
    if (res.canceled || !res.filePath) return false;
    await view.webContents.savePage(res.filePath, 'HTMLComplete');
    return true;
  }

  async openFileInTab(winId: number) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    const res = await dialog.showOpenDialog(mw.win, {
      title: 'Open File in Evori',
      filters: [
        { name: 'Web & Media Files', extensions: ['html', 'htm', 'pdf', 'svg', 'png', 'jpg', 'jpeg', 'webp', 'txt', 'md'] },
        { name: 'All Files', extensions: ['*'] },
      ],
      properties: ['openFile'],
    });
    if (res.canceled || res.filePaths.length === 0) return;
    const fileUrl = 'file:///' + res.filePaths[0].replace(/\\/g, '/');
    await this.newTab(winId, { url: fileUrl, foreground: true });
  }

  // Split View
  splitTab(winId: number, tabId: string, otherTabId?: string) {
    const mw = this.windows.get(winId);
    if (!mw || !this.prefs.splitView) return;
    const existing = mw.splits.find((s) => s.spaceId === mw.spaceId && s.tabs.includes(tabId));
    if (otherTabId && otherTabId !== tabId) {
      if (existing) {
        if (!existing.tabs.includes(otherTabId)) {
          existing.tabs.push(otherTabId);
          existing.ratios = existing.tabs.map(() => 1 / existing.tabs.length);
        }
      } else {
        mw.splits.push({
          id: crypto.randomUUID(),
          tabs: [tabId, otherTabId],
          ratios: [0.5, 0.5],
          focusedId: tabId,
          spaceId: mw.spaceId,
        });
      }
      mw.activeTabId = tabId;
    } else if (!existing) {
      const blank = this.makeBlankTab(mw.spaceId);
      const idx = mw.tabs.findIndex((t) => t.id === tabId);
      mw.tabs.splice(idx + 1, 0, blank);
      mw.splits.push({
        id: crypto.randomUUID(),
        tabs: [tabId, blank.id],
        ratios: [0.5, 0.5],
        focusedId: blank.id,
        spaceId: mw.spaceId,
      });
      mw.activeTabId = blank.id;
    }
    this.broadcastWindow(mw.id);
    this.relayoutWindow(mw);
    this.scheduleSaveSession();
  }

  focusSplitPane(winId: number, tabId: string) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    const split = mw.splits.find((s) => s.spaceId === mw.spaceId && s.tabs.includes(tabId));
    if (split) split.focusedId = tabId;
    mw.activeTabId = tabId;
    this.broadcastWindow(mw.id);
    this.relayoutWindow(mw);
  }

  setSplitRatios(winId: number, splitId: string, ratios: number[]) {
    const mw = this.windows.get(winId);
    const split = mw?.splits.find((s) => s.id === splitId);
    if (!mw || !split || ratios.length !== split.tabs.length) return;
    const sum = ratios.reduce((a, b) => a + b, 0) || 1;
    split.ratios = ratios.map((r) => Math.max(0.15, r / sum));
    this.broadcastWindow(mw.id);
    this.relayoutWindow(mw);
    this.scheduleSaveSession();
  }

  swapSplit(winId: number, splitId: string) {
    const mw = this.windows.get(winId);
    const split = mw?.splits.find((s) => s.id === splitId);
    if (!mw || !split) return;
    split.tabs.reverse();
    split.ratios.reverse();
    this.broadcastWindow(mw.id);
    this.relayoutWindow(mw);
    this.scheduleSaveSession();
  }

  evenSplit(winId: number, splitId: string) {
    const mw = this.windows.get(winId);
    const split = mw?.splits.find((s) => s.id === splitId);
    if (!mw || !split) return;
    split.ratios = split.tabs.map(() => 1 / split.tabs.length);
    this.broadcastWindow(mw.id);
    this.relayoutWindow(mw);
    this.scheduleSaveSession();
  }

  separateSplit(winId: number, tabId: string) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    mw.splits = mw.splits.filter((s) => !s.tabs.includes(tabId));
    this.broadcastWindow(mw.id);
    this.relayoutWindow(mw);
    this.scheduleSaveSession();
  }

  closeSplit(winId: number, splitId: string) {
    const mw = this.windows.get(winId);
    const split = mw?.splits.find((s) => s.id === splitId);
    if (!mw || !split) return;
    const ids = [...split.tabs];
    mw.splits = mw.splits.filter((s) => s.id !== splitId);
    for (const id of ids) {
      this.closeTab(winId, id);
    }
  }

  // Tab Groups
  createTabGroup(winId: number, name: string, tabId?: string) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    const group: TabGroup = {
      id: crypto.randomUUID(),
      name: name.trim() || 'Group',
      color: '#4285f5',
      collapsed: false,
      spaceId: mw.spaceId,
    };
    mw.tabGroups.push(group);
    if (tabId) {
      const tab = mw.tabs.find((t) => t.id === tabId);
      if (tab) {
        tab.pinned = false;
        tab.groupId = group.id;
      }
    }
    this.broadcastWindow(mw.id);
    this.scheduleSaveSession();
  }

  updateTabGroup(winId: number, patch: Partial<TabGroup> & { id: string }) {
    const mw = this.windows.get(winId);
    const group = mw?.tabGroups.find((g) => g.id === patch.id);
    if (!mw || !group) return;
    Object.assign(group, patch);
    this.broadcastWindow(mw.id);
    this.scheduleSaveSession();
  }

  deleteTabGroup(winId: number, groupId: string) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    mw.tabGroups = mw.tabGroups.filter((g) => g.id !== groupId);
    for (const t of mw.tabs) {
      if (t.groupId === groupId) t.groupId = undefined;
    }
    this.broadcastWindow(mw.id);
    this.scheduleSaveSession();
  }

  foldAllGroups(winId: number, collapsed: boolean) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    for (const g of mw.tabGroups) {
      if (g.spaceId === mw.spaceId) g.collapsed = collapsed;
    }
    this.broadcastWindow(mw.id);
    this.scheduleSaveSession();
  }

  toggleFold(winId: number) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    mw.folded = !mw.folded;
    this.broadcastWindow(mw.id);
    this.scheduleSaveSession();
  }

  // Peek
  openPeek(winId: number, url: string) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    if (mw.peekView) {
      mw.win.contentView.removeChildView(mw.peekView);
      this.destroyView(mw.peekView);
      mw.peekView = null;
    }
    const active = mw.tabs.find((t) => t.id === mw.activeTabId);
    const tab = this.makeBlankTab(mw.spaceId, Boolean(active?.shy));
    tab.isBlank = false;
    tab.url = url;
    tab.title = prettyHost(url);
    mw.peekTab = tab;
    mw.peekFromTabId = mw.activeTabId;

    const sess = this.getSessionFor(mw.profileId, mw.spaceId, tab.shy, tab.id);
    const view = new WebContentsView({
      webPreferences: {
        session: sess,
        preload: this.webPreloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    mw.peekView = view;
    this.webContentsToWindow.set(view.webContents.id, {
      winId: mw.id,
      tabId: tab.id,
      role: 'peek',
    });
    this.wireWebContents(mw, tab.id, view.webContents, 'peek');
    mw.win.contentView.addChildView(view);
    void view.webContents.loadURL(url).catch(() => {});
    this.broadcastWindow(mw.id);
    this.relayoutWindow(mw);
  }

  closePeek(winId: number) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    if (mw.peekView) {
      mw.win.contentView.removeChildView(mw.peekView);
      this.destroyView(mw.peekView);
      mw.peekView = null;
    }
    mw.peekTab = null;
    mw.peekFromTabId = null;
    this.broadcastWindow(mw.id);
    this.relayoutWindow(mw);
  }

  keepPeekAsTab(winId: number) {
    const mw = this.windows.get(winId);
    if (!mw || !mw.peekTab) return;
    const url = mw.peekTab.url;
    this.closePeek(winId);
    if (url) {
      void this.newTab(winId, { url, foreground: true });
    }
  }

  // Side Panel
  openSidePanel(
    winId: number,
    opts: { kind: 'site' | 'downloads' | 'extension'; url?: string; title?: string; extensionId?: string }
  ) {
    const mw = this.windows.get(winId);
    if (!mw) return;

    if (
      mw.sidePanel.shown &&
      mw.sidePanel.kind === opts.kind &&
      mw.sidePanel.url === opts.url
    ) {
      this.closeSidePanel(winId);
      return;
    }

    mw.sidePanel = {
      shown: true,
      kind: opts.kind,
      url: opts.url,
      title: opts.title,
      extensionId: opts.extensionId,
    };

    if (opts.kind === 'site' && opts.url) {
      if (!mw.sidePanelView) {
        const sess = this.getSessionFor(mw.profileId, mw.spaceId, false);
        const view = new WebContentsView({
          webPreferences: {
            session: sess,
            preload: this.webPreloadPath,
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        });
        mw.sidePanelView = view;
        this.webContentsToWindow.set(view.webContents.id, {
          winId: mw.id,
          tabId: 'side-panel',
          role: 'sidepanel',
        });
        mw.win.contentView.addChildView(view);
      }
      void mw.sidePanelView.webContents.loadURL(opts.url).catch(() => {});
    } else if (mw.sidePanelView) {
      mw.sidePanelView.setVisible(false);
    }

    this.broadcastWindow(mw.id);
    this.relayoutWindow(mw);
  }

  closeSidePanel(winId: number) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    mw.sidePanel.shown = false;
    if (mw.sidePanelView) {
      mw.sidePanelView.setVisible(false);
      mw.sidePanelView.setBounds({ x: 0, y: 0, width: 0, height: 0 });
    }
    this.broadcastWindow(mw.id);
    this.relayoutWindow(mw);
  }

  // Floating Video PiP
  toggleFloatingVideo(winId: number, tabId: string) {
    const mw = this.windows.get(winId);
    const tab = mw?.tabs.find((t) => t.id === tabId);
    if (!mw || !tab) return;

    if (this.floatWindow && this.floatWindow.tabId === tabId) {
      this.floatWindow.win.close();
      return;
    }

    const view = mw.views.get(tabId);
    if (!view) return;

    if (this.floatWindow) {
      this.floatWindow.win.close();
    }

    mw.win.contentView.removeChildView(view);
    tab.floatingVideo = true;

    const fw = new BrowserWindow({
      width: 440,
      height: 260,
      minWidth: 240,
      minHeight: 150,
      alwaysOnTop: true,
      title: tab.title || 'Floating Video — Evori',
      autoHideMenuBar: true,
      backgroundColor: '#000000',
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    fw.contentView.addChildView(view);
    const syncFloatBounds = () => {
      const [w, h] = fw.getContentSize();
      view.setBounds({ x: 0, y: 0, width: w, height: h });
      view.setVisible(true);
    };
    syncFloatBounds();
    fw.on('resize', syncFloatBounds);

    this.floatWindow = { win: fw, sourceWinId: mw.id, tabId: tab.id, view };
    this.broadcastWindow(mw.id);

    fw.on('closed', () => {
      const targetWin = this.windows.get(mw.id);
      if (targetWin && !targetWin.win.isDestroyed()) {
        fw.contentView.removeChildView(view);
        targetWin.win.contentView.addChildView(view);
        tab.floatingVideo = false;
        this.floatWindow = null;
        this.broadcastWindow(targetWin.id);
        this.relayoutWindow(targetWin);
      } else {
        this.destroyView(view);
        this.floatWindow = null;
      }
    });
  }

  // Find on Page
  findInPage(
    winId: number,
    opts: { needle: string; forward?: boolean; matchCase?: boolean; wholeWords?: boolean; findNext?: boolean }
  ) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    mw.findState.open = true;
    mw.findState.needle = opts.needle;
    if (opts.matchCase !== undefined) mw.findState.matchCase = opts.matchCase;
    if (opts.wholeWords !== undefined) mw.findState.wholeWords = opts.wholeWords;

    const view = mw.activeTabId ? mw.views.get(mw.activeTabId) : undefined;
    if (!view) {
      mw.findState.result = null;
      this.broadcastWindow(mw.id);
      return;
    }

    if (!opts.needle) {
      view.webContents.stopFindInPage('clearSelection');
      mw.findState.result = null;
      this.broadcastWindow(mw.id);
      return;
    }

    view.webContents.findInPage(opts.needle, {
      forward: opts.forward ?? true,
      matchCase: mw.findState.matchCase,
      findNext: opts.findNext ?? false,
    });
    this.broadcastWindow(mw.id);
  }

  stopFind(winId: number) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    mw.findState.open = false;
    mw.findState.result = null;
    const view = mw.activeTabId ? mw.views.get(mw.activeTabId) : undefined;
    if (view) view.webContents.stopFindInPage('clearSelection');
    this.broadcastWindow(mw.id);
  }

  // Reader Mode, Curtain, Dusk
  async toggleReaderMode(winId: number, tabId: string) {
    const mw = this.windows.get(winId);
    const tab = mw?.tabs.find((t) => t.id === tabId);
    const view = mw?.views.get(tabId);
    if (!mw || !tab || !view) return;

    if (tab.readerActive) {
      tab.readerActive = false;
      view.webContents.reload();
      this.broadcastWindow(mw.id);
      return;
    }
    const look = this.prefs.readerFollowsLook ? this.prefs.look : 'light';
    try {
      const ok = await view.webContents.executeJavaScript(buildReaderActivationScript(look));
      if (ok) {
        tab.readerActive = true;
        this.broadcastWindow(mw.id);
      }
    } catch {
      // ignore
    }
  }

  async startCurtainPicker(winId: number, tabId: string) {
    const mw = this.windows.get(winId);
    const view = mw?.views.get(tabId);
    if (!mw || !view) return;
    try {
      await view.webContents.executeJavaScript(buildCurtainPickerScript());
      view.webContents.focus();
    } catch {
      // ignore
    }
  }

  addVeilForWebContents(wcId: number, rule: { selector: string; label: string; note?: string }) {
    const meta = this.webContentsToWindow.get(wcId);
    if (!meta) return;
    const mw = this.windows.get(meta.winId);
    const tab = mw?.tabs.find((t) => t.id === meta.tabId);
    if (!mw || !tab || !tab.url) return;
    let host = '';
    try {
      host = new URL(tab.url).hostname.toLowerCase().replace(/^www\./, '');
    } catch {
      return;
    }
    if (!host) return;
    const list = this.veilsByHost[host] || [];
    if (!list.some((v) => v.selector === rule.selector)) {
      list.push({
        selector: rule.selector,
        label: rule.label,
        note: rule.note,
        date: Date.now(),
      });
      this.veilsByHost[host] = list;
      store.saveVeils(this.veilsByHost);
    }
    const view = mw.views.get(tab.id);
    if (view) {
      void view.webContents.insertCSS(`${rule.selector} { display: none !important; }`).catch(() => {});
    }
    this.broadcastShared();
  }

  removeVeil(host: string, selector: string) {
    const list = this.veilsByHost[host];
    if (!list) return;
    const next = list.filter((v) => v.selector !== selector);
    if (next.length === 0) delete this.veilsByHost[host];
    else this.veilsByHost[host] = next;
    store.saveVeils(this.veilsByHost);
    this.broadcastShared();
  }

  clearVeilsForHost(host: string) {
    delete this.veilsByHost[host];
    store.saveVeils(this.veilsByHost);
    this.broadcastShared();
  }

  toggleDuskSite(host: string, dark: boolean) {
    const clean = host.toLowerCase().replace(/^www\./, '');
    this.duskOverrides[clean] = dark;
    store.saveDuskOverrides(this.duskOverrides);
    this.refreshDuskInAllTabs();
    this.broadcastShared();
  }

  toggleDuskPaused() {
    this.duskPaused = !this.duskPaused;
    this.refreshDuskInAllTabs();
    this.broadcastShared();
  }

  // Omnibox Suggestions
  async getSuggestions(winId: number, query: string, tabId?: string): Promise<SuggestionItem[]> {
    const mw = this.windows.get(winId);
    const trimmed = query.trim();
    const lower = trimmed.toLowerCase();
    const results: SuggestionItem[] = [];
    const seenUrls = new Set<string>();

    if (!trimmed) return [];

    // 1. Exact address command
    if (this.prefs.addressCommands) {
      const exactCmd = matchExactAddressCommand(trimmed);
      if (exactCmd) {
        results.push({
          id: `cmd-${exactCmd.id}`,
          kind: 'command',
          key: exactCmd.title,
          title: 'Evori command',
          url: '',
          commandId: exactCmd.id,
          shortcut: exactCmd.shortcut,
        });
      }
    }

    // 2. Open tabs across spaces in this profile
    if (mw) {
      for (const tab of mw.tabs) {
        if (tab.isBlank || !tab.url) continue;
        const hay = `${tab.customTitle || tab.title} ${tab.url}`.toLowerCase();
        if (hay.includes(lower)) {
          seenUrls.add(tab.url);
          results.push({
            id: `open-${tab.id}`,
            kind: 'open',
            key: tab.url,
            title: tab.customTitle || tab.title || prettyHost(tab.url),
            url: tab.url,
            tabId: tab.id,
            pinned: tab.pinned,
            favicon: tab.favicon,
          });
        }
        if (results.length >= 4) break;
      }
    }

    // 3. Bookmarks for this profile
    if (mw) {
      const bms = this.bookmarksByProfile.get(mw.profileId) || [];
      const flat: BookmarkNode[] = [];
      const walk = (nodes: BookmarkNode[]) => {
        for (const n of nodes) {
          if (n.url) flat.push(n);
          if (n.children) walk(n.children);
        }
      };
      walk(bms);
      for (const b of flat) {
        if (!b.url || seenUrls.has(b.url)) continue;
        if (`${b.title} ${b.url}`.toLowerCase().includes(lower)) {
          seenUrls.add(b.url);
          results.push({
            id: `bm-${b.id}`,
            kind: 'bookmark',
            key: b.url,
            title: b.title,
            url: b.url,
          });
        }
        if (results.length >= 7) break;
      }
    }

    // 4. Visited History (weighted by visitCount & recency)
    if (mw) {
      const matchingHistory = this.history
        .filter(
          (h) =>
            h.profileId === mw.profileId &&
            !seenUrls.has(h.url) &&
            `${h.title} ${h.url}`.toLowerCase().includes(lower)
        )
        .sort((a, b) => {
          const scoreA = a.visitCount * 10 + a.lastVisited / 1e11;
          const scoreB = b.visitCount * 10 + b.lastVisited / 1e11;
          return scoreB - scoreA;
        })
        .slice(0, 5);

      for (const h of matchingHistory) {
        seenUrls.add(h.url);
        results.push({
          id: `hist-${h.id}`,
          kind: 'visited',
          key: h.url,
          title: h.title || prettyHost(h.url),
          url: h.url,
          favicon: h.favicon,
        });
      }
    }

    // 4b. Recent search history queries
    if (mw) {
      const matchingSearches = this.searchHistory
        .filter(
          (s) =>
            s.profileId === mw.profileId &&
            !seenUrls.has(s.url) &&
            s.query.toLowerCase().includes(lower)
        )
        .slice(0, 3);
      for (const s of matchingSearches) {
        seenUrls.add(s.url);
        results.push({
          id: `search-hist-${s.id}`,
          kind: 'search',
          key: s.query,
          title: `Recent search · ${s.engine}`,
          url: s.url,
        });
      }
    }

    // 5. Known sites
    for (const k of KNOWN_SITES) {
      if (seenUrls.has(k.url)) continue;
      if (k.key.includes(lower) || k.title.toLowerCase().includes(lower)) {
        seenUrls.add(k.url);
        results.push({
          id: `known-${k.key}`,
          kind: 'known',
          key: k.key,
          title: k.title,
          url: k.url,
        });
      }
      if (results.length >= 10) break;
    }

    // 6. Near address commands
    if (this.prefs.addressCommands) {
      for (const cmd of matchNearAddressCommands(trimmed)) {
        if (results.some((r) => r.commandId === cmd.id)) continue;
        results.push({
          id: `cmd-near-${cmd.id}`,
          kind: 'command',
          key: cmd.title,
          title: 'Evori command',
          url: '',
          commandId: cmd.id,
          shortcut: cmd.shortcut,
        });
      }
    }

    // 7. Live search engine suggestions (never from private tab, never for URLs/paths)
    const activeTab = mw?.tabs.find((t) => t.id === (tabId || mw.activeTabId));
    if (
      this.prefs.searchSuggestions &&
      !activeTab?.shy &&
      isSendableForSuggestions(trimmed)
    ) {
      const engine = SEARCH_ENGINES.find((e) => e.id === this.prefs.searchEngine);
      const endpoint =
        this.prefs.searchEngine === 'custom'
          ? this.prefs.customSuggestUrl || null
          : engine?.suggestEndpoint ?? null;
      if (endpoint && endpoint.startsWith('https://')) {
        try {
          const suggestUrl = buildSearchUrl(trimmed, endpoint);
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 750);
          const resp = await fetch(suggestUrl, { signal: ctrl.signal });
          clearTimeout(timer);
          if (resp.ok) {
            const json = await resp.json();
            const list: string[] = Array.isArray(json) && Array.isArray(json[1]) ? json[1] : [];
            const tpl = getEngineTemplate(this.prefs.searchEngine, this.prefs.customSearchUrl);
            for (const s of list.slice(0, 4)) {
              if (typeof s === 'string' && s.trim() && s.toLowerCase() !== lower) {
                results.push({
                  id: `sug-${s}`,
                  kind: 'suggested',
                  key: s,
                  title: `Search ${engine?.title || 'Web'}`,
                  url: buildSearchUrl(s, tpl),
                });
              }
            }
          }
        } catch {
          // ignore network timeout/offline
        }
      }
    }

    return results.slice(0, 10);
  }

  executeCommand(winId: number, commandId: string) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    switch (commandId) {
      case 'app.settings':
        this.openInternalPage(winId, 'settings');
        break;
      case 'file.newTab':
        void this.newTab(winId, { foreground: true });
        break;
      case 'file.newPrivateTab':
        void this.newTab(winId, { foreground: true, shy: true });
        break;
      case 'spaces.new':
        this.sendUiAction(mw, 'open-new-space');
        break;
      case 'bookmarks.show':
        this.openInternalPage(winId, 'bookmarks');
        break;
      case 'history.show':
        this.openInternalPage(winId, 'history');
        break;
      case 'history.downloads':
        this.openInternalPage(winId, 'downloads');
        break;
      case 'app.passwords':
        this.openInternalPage(winId, 'passwords');
        break;
      case 'view.sidebar':
        this.updatePreferences({ sidebar: !this.prefs.sidebar });
        break;
      case 'view.fold':
        this.toggleFold(winId);
        break;
      case 'view.reader':
        if (mw.activeTabId) void this.toggleReaderMode(winId, mw.activeTabId);
        break;
      case 'view.hideElement':
        if (mw.activeTabId) void this.startCurtainPicker(winId, mw.activeTabId);
        break;
      case 'view.split':
        if (mw.activeTabId) this.splitTab(winId, mw.activeTabId);
        break;
      case 'file.import':
        this.openInternalPage(winId, 'import');
        break;
      case 'app.archive':
        this.openInternalPage(winId, 'archive');
        break;
    }
  }

  // Spaces & Profiles
  selectSpace(winId: number, spaceId: string) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    const space = this.spaces.find((s) => s.id === spaceId && s.profileId === mw.profileId);
    if (!space) return;
    mw.spaceId = spaceId;
    const spaceTabs = mw.tabs.filter((t) => t.spaceId === spaceId);
    if (spaceTabs.length === 0) {
      const blank = this.makeBlankTab(spaceId);
      mw.tabs.push(blank);
      mw.activeTabId = blank.id;
    } else if (!spaceTabs.some((t) => t.id === mw.activeTabId)) {
      const next = spaceTabs[0];
      mw.activeTabId = next.id;
      if (next.asleep && !next.isBlank && !next.internalPage) {
        this.wakeTab(mw, next);
      }
    }
    this.broadcastWindow(mw.id);
    this.relayoutWindow(mw);
    this.scheduleSaveSession();
  }

  createSpace(winId: number, input: Omit<Space, 'id'>): Space {
    const mw = this.windows.get(winId);
    const space: Space = {
      ...input,
      id: crypto.randomUUID(),
      profileId: input.profileId || mw?.profileId || PERSONAL_PROFILE_ID,
    };
    this.spaces.push(space);
    store.saveSpaces(this.spaces);
    if (!this.prefs.usesSpaces) {
      this.prefs.usesSpaces = true;
      store.savePreferences(this.prefs);
    }
    this.broadcastShared();
    if (mw) this.selectSpace(mw.id, space.id);
    return space;
  }

  updateSpace(space: Space) {
    const idx = this.spaces.findIndex((s) => s.id === space.id);
    if (idx !== -1) {
      this.spaces[idx] = space;
      store.saveSpaces(this.spaces);
      this.broadcastShared();
    }
  }

  deleteSpace(spaceId: string) {
    if (spaceId === FIRST_SPACE_ID) return;
    this.spaces = this.spaces.filter((s) => s.id !== spaceId);
    store.saveSpaces(this.spaces);
    for (const mw of this.windows.values()) {
      for (const t of mw.tabs.filter((x) => x.spaceId === spaceId)) {
        const v = mw.views.get(t.id);
        if (v) {
          mw.win.contentView.removeChildView(v);
          this.destroyView(v);
          mw.views.delete(t.id);
        }
      }
      mw.tabs = mw.tabs.filter((t) => t.spaceId !== spaceId);
      if (mw.spaceId === spaceId) {
        const fallback = this.spaces.find((s) => s.profileId === mw.profileId) || this.spaces[0];
        this.selectSpace(mw.id, fallback.id);
      }
    }
    this.broadcastShared();
    this.scheduleSaveSession();
  }

  moveTabToSpace(winId: number, tabId: string, targetSpaceId: string) {
    const mw = this.windows.get(winId);
    const tab = mw?.tabs.find((t) => t.id === tabId);
    if (!mw || !tab) return;
    tab.spaceId = targetSpaceId;
    tab.groupId = undefined;
    if (mw.activeTabId === tabId) {
      const remaining = mw.tabs.filter((t) => t.spaceId === mw.spaceId);
      if (remaining.length === 0) {
        const blank = this.makeBlankTab(mw.spaceId);
        mw.tabs.push(blank);
        mw.activeTabId = blank.id;
      } else {
        mw.activeTabId = remaining[0].id;
      }
    }
    this.broadcastWindow(mw.id);
    this.relayoutWindow(mw);
    this.scheduleSaveSession();
  }

  createProfile(name: string): Profile {
    const spaceId = crypto.randomUUID();
    const profile: Profile = {
      id: crypto.randomUUID(),
      name: name.trim() || 'Work',
      homeSpaceId: spaceId,
    };
    this.profiles.push(profile);
    this.spaces.push({
      id: spaceId,
      name: profile.name,
      colorIndex: 1,
      icon: 'briefcase',
      sharesSignIns: true,
      profileId: profile.id,
    });
    this.bookmarksByProfile.set(profile.id, []);
    store.saveProfiles(this.profiles);
    store.saveSpaces(this.spaces);
    store.saveBookmarks(profile.id, []);
    this.broadcastShared();
    return profile;
  }

  openProfileWindow(profileId: string) {
    const existing = Array.from(this.windows.values()).find((w) => w.profileId === profileId);
    if (existing) {
      if (existing.win.isMinimized()) existing.win.restore();
      existing.win.focus();
      return;
    }
    this.createWindow(undefined, { profileId });
  }

  deleteProfile(profileId: string) {
    if (profileId === PERSONAL_PROFILE_ID) return;
    this.profiles = this.profiles.filter((p) => p.id !== profileId);
    this.spaces = this.spaces.filter((s) => s.profileId !== profileId);
    this.bookmarksByProfile.delete(profileId);
    this.history = this.history.filter((h) => h.profileId !== profileId);
    store.saveProfiles(this.profiles);
    store.saveSpaces(this.spaces);
    store.saveHistory(this.history);
    for (const mw of this.windows.values()) {
      if (mw.profileId === profileId) mw.win.close();
    }
    this.broadcastShared();
  }

  // Bookmarks
  toggleBookmarkForTab(winId: number, tabId: string) {
    const mw = this.windows.get(winId);
    const tab = mw?.tabs.find((t) => t.id === tabId);
    if (!mw || !tab || !tab.url || tab.isBlank || tab.internalPage) return;

    const list = this.bookmarksByProfile.get(mw.profileId) || [];
    const removeByUrl = (nodes: BookmarkNode[]): { nodes: BookmarkNode[]; removed: boolean } => {
      let removed = false;
      const out: BookmarkNode[] = [];
      for (const n of nodes) {
        if (n.url === tab.url) {
          removed = true;
          continue;
        }
        if (n.children) {
          const child = removeByUrl(n.children);
          if (child.removed) removed = true;
          out.push({ ...n, children: child.nodes });
        } else {
          out.push(n);
        }
      }
      return { nodes: out, removed };
    };

    const res = removeByUrl(list);
    if (res.removed) {
      this.bookmarksByProfile.set(mw.profileId, res.nodes);
      this.sendUiAction(mw, 'toast', 'Bookmark removed');
    } else {
      const next: BookmarkNode[] = [
        {
          id: crypto.randomUUID(),
          title: tab.title || prettyHost(tab.url),
          url: tab.url,
          createdAt: Date.now(),
        },
        ...list,
      ];
      this.bookmarksByProfile.set(mw.profileId, next);
      this.sendUiAction(mw, 'toast', 'Bookmarked');
    }
    store.saveBookmarks(mw.profileId, this.bookmarksByProfile.get(mw.profileId)!);
    this.broadcastShared();
  }

  addBookmark(profileId: string, node: Omit<BookmarkNode, 'id'>, parentId?: string) {
    const list = this.bookmarksByProfile.get(profileId) || [];
    const created: BookmarkNode = { ...node, id: crypto.randomUUID(), createdAt: Date.now() };
    if (!parentId) {
      list.unshift(created);
    } else {
      const insertInto = (nodes: BookmarkNode[]): boolean => {
        for (const n of nodes) {
          if (n.id === parentId && !n.url) {
            n.children = [...(n.children || []), created];
            return true;
          }
          if (n.children && insertInto(n.children)) return true;
        }
        return false;
      };
      if (!insertInto(list)) list.unshift(created);
    }
    this.bookmarksByProfile.set(profileId, list);
    store.saveBookmarks(profileId, list);
    this.broadcastShared();
  }

  updateBookmark(profileId: string, id: string, patch: Partial<BookmarkNode>) {
    const list = this.bookmarksByProfile.get(profileId) || [];
    const updateTree = (nodes: BookmarkNode[]): boolean => {
      for (const n of nodes) {
        if (n.id === id) {
          Object.assign(n, patch);
          return true;
        }
        if (n.children && updateTree(n.children)) return true;
      }
      return false;
    };
    updateTree(list);
    this.bookmarksByProfile.set(profileId, list);
    store.saveBookmarks(profileId, list);
    this.broadcastShared();
  }

  deleteBookmark(profileId: string, id: string) {
    const list = this.bookmarksByProfile.get(profileId) || [];
    const filterTree = (nodes: BookmarkNode[]): BookmarkNode[] =>
      nodes
        .filter((n) => n.id !== id)
        .map((n) => (n.children ? { ...n, children: filterTree(n.children) } : n));
    this.bookmarksByProfile.set(profileId, filterTree(list));
    store.saveBookmarks(profileId, this.bookmarksByProfile.get(profileId)!);
    this.broadcastShared();
  }

  mergeBookmarks(profileId: string, incoming: BookmarkNode[]): number {
    const existing = this.bookmarksByProfile.get(profileId) || [];
    const seen = new Set<string>();
    const collect = (nodes: BookmarkNode[]) => {
      for (const n of nodes) {
        if (n.url) seen.add(n.url);
        if (n.children) collect(n.children);
      }
    };
    collect(existing);

    let added = 0;
    const filterNew = (nodes: BookmarkNode[]): BookmarkNode[] => {
      const out: BookmarkNode[] = [];
      for (const n of nodes) {
        if (n.url) {
          if (!seen.has(n.url)) {
            seen.add(n.url);
            added++;
            out.push(n);
          }
        } else if (n.children) {
          const ch = filterNew(n.children);
          if (ch.length > 0) out.push({ ...n, children: ch });
        }
      }
      return out;
    };
    const filtered = filterNew(incoming);
    if (filtered.length > 0) {
      this.bookmarksByProfile.set(profileId, [...existing, ...filtered]);
      store.saveBookmarks(profileId, this.bookmarksByProfile.get(profileId)!);
      this.broadcastShared();
    }
    return added;
  }

  async exportBookmarks(profileId: string): Promise<boolean> {
    const list = this.bookmarksByProfile.get(profileId) || [];
    const res = await dialog.showSaveDialog({
      title: 'Export Bookmarks',
      defaultPath: 'Evori-Bookmarks.html',
      filters: [{ name: 'Bookmarks HTML', extensions: ['html'] }],
    });
    if (res.canceled || !res.filePath) return false;
    fs.writeFileSync(res.filePath, exportBookmarksHtml(list), 'utf8');
    return true;
  }

  // History
  private recordHistory(profileId: string, url: string, title: string, favicon?: string) {
    const existing = this.history.find((h) => h.url === url && h.profileId === profileId);
    if (existing) {
      existing.visitCount++;
      existing.lastVisited = Date.now();
      if (title) existing.title = title;
      if (favicon) existing.favicon = favicon;
    } else {
      this.history.unshift({
        id: crypto.randomUUID(),
        url,
        title: title || prettyHost(url),
        visitCount: 1,
        lastVisited: Date.now(),
        favicon,
        profileId,
      });
    }
    if (this.history.length > 5000) this.history = this.history.slice(0, 5000);
    store.saveHistory(this.history);
    this.broadcastShared();
  }

  mergeHistory(entries: HistoryEntry[]): number {
    const existingUrls = new Set(this.history.map((h) => `${h.profileId}:${h.url}`));
    let added = 0;
    for (const e of entries) {
      const k = `${e.profileId}:${e.url}`;
      if (!existingUrls.has(k)) {
        existingUrls.add(k);
        this.history.push(e);
        added++;
      }
    }
    this.history.sort((a, b) => b.lastVisited - a.lastVisited);
    if (this.history.length > 5000) this.history = this.history.slice(0, 5000);
    store.saveHistory(this.history);
    this.broadcastShared();
    return added;
  }

  private recordSearchHistory(profileId: string, query: string, url: string, engine: string) {
    const cleanQuery = query.trim();
    if (!cleanQuery) return;
    const now = Date.now();
    const existing = this.searchHistory.find(
      (s) => s.profileId === profileId && s.query.toLowerCase() === cleanQuery.toLowerCase() && s.url === url
    );
    if (existing) {
      existing.timestamp = now;
    } else {
      this.searchHistory.unshift({
        id: crypto.randomUUID(),
        query: cleanQuery,
        url,
        engine,
        timestamp: now,
        profileId,
      });
    }
    if (this.searchHistory.length > 2000) this.searchHistory = this.searchHistory.slice(0, 2000);
    store.saveSearchHistory(this.searchHistory);
    this.broadcastShared();
  }

  deleteHistoryEntry(id: string) {
    this.history = this.history.filter((h) => h.id !== id);
    store.saveHistory(this.history);
    this.broadcastShared();
  }

  clearHistory(opts: HistoryClearRange | ClearHistoryOptions): ClearHistoryResult {
    const result = pruneHistoryDatabases(this.history, this.searchHistory, opts);
    this.history = result.remainingHistory;
    this.searchHistory = result.remainingSearchHistory;
    store.saveHistory(this.history);
    store.saveSearchHistory(this.searchHistory);
    this.broadcastShared();
    return {
      removedUrls: result.removedUrls,
      removedSearches: result.removedSearches,
    };
  }

  // Archive & Sleep
  private checkIdleAndArchive() {
    const now = Date.now();
    const sleepMs = this.prefs.sleepAfterMinutes > 0 ? this.prefs.sleepAfterMinutes * 60_000 : 0;
    const archiveMs = this.prefs.tabLifeHours > 0 ? this.prefs.tabLifeHours * 3600_000 : 0;

    for (const mw of this.windows.values()) {
      let changed = false;
      const activeSplit = mw.splits.find((s) => s.tabs.includes(mw.activeTabId || ''));
      const activeIds = new Set(activeSplit ? activeSplit.tabs : mw.activeTabId ? [mw.activeTabId] : []);

      for (const tab of [...mw.tabs]) {
        if (activeIds.has(tab.id) || tab.keepAwake || tab.playing || tab.audible) continue;
        const idle = now - tab.lastActiveAt;

        if (archiveMs > 0 && !tab.pinned && !tab.isBlank && !tab.internalPage && !tab.shy && idle > archiveMs) {
          this.archive.unshift({
            id: crypto.randomUUID(),
            title: tab.customTitle || tab.title || prettyHost(tab.url),
            url: tab.url,
            favicon: tab.favicon,
            spaceId: tab.spaceId,
            archivedAt: now,
          });
          this.closeTab(mw.id, tab.id);
          changed = true;
          continue;
        }

        if (sleepMs > 0 && !tab.asleep && !tab.isBlank && !tab.internalPage && idle > sleepMs) {
          const view = mw.views.get(tab.id);
          if (view) {
            mw.win.contentView.removeChildView(view);
            this.destroyView(view);
            mw.views.delete(tab.id);
          }
          tab.asleep = true;
          changed = true;
        }
      }

      if (changed) {
        store.saveArchive(this.archive);
        this.broadcastWindow(mw.id);
        this.broadcastShared();
      }
    }
  }

  restoreArchivedTab(winId: number, id: string) {
    const item = this.archive.find((a) => a.id === id);
    if (!item) return;
    this.archive = this.archive.filter((a) => a.id !== id);
    store.saveArchive(this.archive);
    this.broadcastShared();
    void this.newTab(winId, { url: item.url, foreground: true });
  }

  clearArchive() {
    this.archive = [];
    store.saveArchive(this.archive);
    this.broadcastShared();
  }

  // Permissions & Site Data
  setPermission(origin: string, permission: string, allowed: boolean) {
    const idx = this.permissions.findIndex(
      (p) => p.origin === origin && p.permission === permission
    );
    if (idx !== -1) this.permissions[idx].allowed = allowed;
    else this.permissions.push({ origin, permission, allowed });
    store.savePermissions(this.permissions);
    this.broadcastShared();
  }

  forgetPermissions(origin?: string) {
    if (origin) {
      this.permissions = this.permissions.filter((p) => p.origin !== origin);
    } else {
      this.permissions = [];
    }
    store.savePermissions(this.permissions);
    this.broadcastShared();
  }

  async clearSiteData(winId: number, host: string) {
    const mw = this.windows.get(winId);
    if (!mw) return;
    const sess = this.getSessionFor(mw.profileId, mw.spaceId, false);
    const originHttps = `https://${host}`;
    const originHttp = `http://${host}`;
    await sess.clearStorageData({ origin: originHttps }).catch(() => {});
    await sess.clearStorageData({ origin: originHttp }).catch(() => {});
  }

  // Preferences & Theme Images
  updatePreferences(patch: Partial<Preferences>) {
    const prevLook = this.prefs.look;
    const prevDusk = this.prefs.duskEnabled;
    this.prefs = {
      ...this.prefs,
      ...patch,
      homeTuning: patch.homeTuning
        ? { ...this.prefs.homeTuning, ...patch.homeTuning }
        : this.prefs.homeTuning,
      customShortcuts: patch.customShortcuts
        ? { ...this.prefs.customShortcuts, ...patch.customShortcuts }
        : this.prefs.customShortcuts,
    };
    shieldEngine.setEnabled(this.prefs.shieldEnabled);
    if (patch.look !== undefined && patch.look !== prevLook) {
      this.applyLookTheme();
    }
    if (patch.look !== undefined || patch.duskEnabled !== undefined && patch.duskEnabled !== prevDusk) {
      this.refreshDuskInAllTabs();
    }
    store.savePreferences(this.prefs);
    this.broadcastShared();
    this.broadcastAllWindows();
  }

  async chooseThemeImage(winId: number): Promise<string | null> {
    const mw = this.windows.get(winId);
    const res = await dialog.showOpenDialog(mw?.win ?? BrowserWindow.getFocusedWindow()!, {
      title: 'Choose New Tab Background Image',
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }],
      properties: ['openFile'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const src = res.filePaths[0];
    const themeDir = store.filePath('Theme');
    fs.mkdirSync(themeDir, { recursive: true });
    const ext = path.extname(src) || '.png';
    const dest = path.join(themeDir, `home${ext}`);
    fs.copyFileSync(src, dest);
    const dataUrl = `data:image/${ext.slice(1) || 'png'};base64,${fs.readFileSync(dest).toString('base64')}`;
    this.updatePreferences({
      homeTheme: 'image',
      homeTuning: { ...this.prefs.homeTuning, imagePath: dataUrl },
    });
    return dataUrl;
  }

  async chooseDownloadsFolder(winId: number): Promise<string | null> {
    const mw = this.windows.get(winId);
    const res = await dialog.showOpenDialog(mw?.win ?? BrowserWindow.getFocusedWindow()!, {
      title: 'Choose Downloads Folder',
      properties: ['openDirectory'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const folder = res.filePaths[0];
    this.updatePreferences({ downloadsFolder: folder });
    return folder;
  }

  setAsDefaultBrowser(): boolean {
    const okHttp = app.setAsDefaultProtocolClient('http');
    const okHttps = app.setAsDefaultProtocolClient('https');
    app.setAsDefaultProtocolClient('evori');
    // Also open Windows Default Apps settings so the user can confirm on Win 10/11
    if (process.platform === 'win32') {
      void shell.openExternal('ms-settings:defaultapps');
    }
    this.broadcastShared();
    return okHttp || okHttps;
  }

  // Persistence
  private scheduleSaveSession() {
    if (this.sessionSaveTimer) clearTimeout(this.sessionSaveTimer);
    this.sessionSaveTimer = setTimeout(() => this.saveSessionNow(), 400);
  }

  private saveSessionNow() {
    const snapshots: SavedWindowSession[] = [];
    for (const mw of this.windows.values()) {
      if (mw.isPopup || mw.isLittle || mw.win.isDestroyed()) continue;
      const b = mw.win.getBounds();
      snapshots.push({
        id: String(mw.id),
        bounds: { ...b, maximized: mw.win.isMaximized() },
        profileId: mw.profileId,
        spaceId: mw.spaceId,
        folded: mw.folded,
        tabs: mw.tabs.filter((t) => !t.shy),
        activeTabId: mw.activeTabId,
        tabGroups: mw.tabGroups,
        pinFolders: mw.pinFolders,
        splits: mw.splits,
      });
    }
    store.saveSession(snapshots);
  }

  // Relay from webPreload
  handleWebLinkHover(wcId: number, href: string) {
    const meta = this.webContentsToWindow.get(wcId);
    if (!meta) return;
    const mw = this.windows.get(meta.winId);
    if (!mw) return;
    if (mw.hoveredLink !== href) {
      mw.hoveredLink = href;
      this.broadcastWindow(mw.id);
    }
  }

  handleModifiedLinkClick(
    wcId: number,
    payload: { url: string; shiftKey: boolean; altKey: boolean; ctrlKey: boolean }
  ) {
    const meta = this.webContentsToWindow.get(wcId);
    if (!meta || !this.prefs.peekEnabled) return;
    const mw = this.windows.get(meta.winId);
    if (!mw) return;
    const match =
      (this.prefs.peekClick === 'shift' && payload.shiftKey && !payload.altKey && !payload.ctrlKey) ||
      (this.prefs.peekClick === 'altShift' && payload.shiftKey && payload.altKey) ||
      (this.prefs.peekClick === 'ctrlAlt' && payload.ctrlKey && payload.altKey);
    if (match) {
      this.openPeek(mw.id, payload.url);
    }
  }

  handleFormLoginSubmitted(wcId: number, data: { host: string; username: string; password: string }) {
    if (!this.prefs.offerSavePasswords) return;
    const meta = this.webContentsToWindow.get(wcId);
    if (!meta) return;
    const mw = this.windows.get(meta.winId);
    const tab = mw?.tabs.find((t) => t.id === meta.tabId);
    if (!mw || tab?.shy) return;
    this.sendUiAction(mw, 'offer-save-password', data);
  }

  handleLoginFieldFocused(wcId: number, data: { host: string }) {
    if (!this.prefs.autofillForms) return;
    const meta = this.webContentsToWindow.get(wcId);
    if (!meta) return;
    const mw = this.windows.get(meta.winId);
    if (!mw) return;
    const matches = vault.matchingForHost(data.host, false);
    if (matches.length > 0) {
      this.sendUiAction(mw, 'offer-autofill', { tabId: meta.tabId, host: data.host, matches });
    }
  }

  async fillCredentialInTab(winId: number, tabId: string, credentialId: string) {
    const mw = this.windows.get(winId);
    const view = mw?.views.get(tabId);
    if (!mw || !view) return;
    const tab = mw.tabs.find((t) => t.id === tabId);
    if (!tab?.url) return;
    let host = '';
    try {
      host = new URL(tab.url).hostname;
    } catch {
      return;
    }
    const matches = vault.matchingForHost(host, true);
    const found = matches.find((m) => m.id === credentialId);
    if (!found || !found.password) return;
    vault.markUsed(credentialId);

    const script = `(function(u, p){
      var pass = document.querySelector('input[type="password"]');
      var user = document.querySelector('input[type="email"], input[type="text"], input[name*="user" i], input[name*="email" i]');
      function setVal(el, val){
        if(!el) return;
        var setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
      setVal(user, u);
      setVal(pass, p);
    })(${JSON.stringify(found.username)}, ${JSON.stringify(found.password)})`;

    try {
      await view.webContents.executeJavaScript(script);
    } catch {
      // ignore
    }
  }

  handleWebEscape(wcId: number) {
    const meta = this.webContentsToWindow.get(wcId);
    if (!meta) return;
    const mw = this.windows.get(meta.winId);
    if (!mw) return;
    if (mw.findState.open) {
      this.stopFind(mw.id);
    } else if (mw.peekTab) {
      this.closePeek(mw.id);
    }
  }

  getActiveWindowId(): number | undefined {
    const focused = BrowserWindow.getFocusedWindow();
    if (focused && this.windows.has(focused.id)) return focused.id;
    return this.windows.keys().next().value;
  }

  openExternalUrlInBestWindow(url: string) {
    const winId = this.getActiveWindowId();
    if (!winId) {
      this.createWindow(undefined, { initialUrl: url });
      return;
    }
    const mw = this.windows.get(winId)!;
    if (this.prefs.littleWindowsForExternalLinks) {
      this.openLittleWindow(mw.profileId, mw.spaceId, url);
    } else {
      void this.newTab(winId, { url, foreground: true });
      if (mw.win.isMinimized()) mw.win.restore();
      mw.win.focus();
    }
  }

  showNotification(title: string, body: string) {
    if (Notification.isSupported()) {
      new Notification({ title, body }).show();
    }
  }
}

export const browserManager = new BrowserManager();
