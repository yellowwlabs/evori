import { contextBridge, ipcRenderer } from 'electron';
import {
  AppSharedSnapshot,
  BookmarkNode,
  BrowserStateSnapshot,
  ClearHistoryOptions,
  ClearHistoryResult,
  HistoryClearRange,
  Preferences,
  Space,
  SuggestionItem,
  TabGroup,
} from '../shared/types';

// Privileged IPC bridge exclusively for Evori Chrome UI renderer.
const evoriApi = {
  // Initial load & subscriptions
  getInitialState: (): Promise<{ window: BrowserStateSnapshot; shared: AppSharedSnapshot }> =>
    ipcRenderer.invoke('evori:get-initial-state'),

  onWindowState: (cb: (state: BrowserStateSnapshot) => void) => {
    const handler = (_: Electron.IpcRendererEvent, state: BrowserStateSnapshot) => cb(state);
    ipcRenderer.on('evori:window-state', handler);
    return () => ipcRenderer.removeListener('evori:window-state', handler);
  },

  onSharedState: (cb: (shared: AppSharedSnapshot) => void) => {
    const handler = (_: Electron.IpcRendererEvent, shared: AppSharedSnapshot) => cb(shared);
    ipcRenderer.on('evori:shared-state', handler);
    return () => ipcRenderer.removeListener('evori:shared-state', handler);
  },

  onUiAction: (cb: (action: { type: string; payload?: any }) => void) => {
    const handler = (_: Electron.IpcRendererEvent, action: { type: string; payload?: any }) => cb(action);
    ipcRenderer.on('evori:ui-action', handler);
    return () => ipcRenderer.removeListener('evori:ui-action', handler);
  },

  // Window controls
  windowMinimize: () => ipcRenderer.send('evori:window-control', 'minimize'),
  windowMaximize: () => ipcRenderer.send('evori:window-control', 'maximize'),
  windowClose: () => ipcRenderer.send('evori:window-control', 'close'),
  newWindow: () => ipcRenderer.send('evori:new-window'),

  // Layout bounds reporting so WebContentsView aligns pixel-perfectly with the stage
  setStageBounds: (bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
    sidePanel?: { x: number; y: number; width: number; height: number } | null;
    peek?: { x: number; y: number; width: number; height: number } | null;
    overlayBlocking: boolean;
  }) => ipcRenderer.send('evori:set-stage-bounds', bounds),

  // Tabs & Navigation
  newTab: (opts?: { url?: string; foreground?: boolean; pinned?: boolean; shy?: boolean; groupId?: string }) =>
    ipcRenderer.invoke('evori:new-tab', opts),
  navigateTab: (tabId: string, input: string) =>
    ipcRenderer.invoke('evori:navigate-tab', { tabId, input }),
  selectTab: (tabId: string) => ipcRenderer.send('evori:select-tab', tabId),
  closeTab: (tabId: string) => ipcRenderer.send('evori:close-tab', tabId),
  closeOtherTabs: (tabId: string) => ipcRenderer.send('evori:close-other-tabs', tabId),
  closeTabsBelow: (tabId: string) => ipcRenderer.send('evori:close-tabs-below', tabId),
  reopenClosedTab: () => ipcRenderer.send('evori:reopen-closed-tab'),
  duplicateTab: (tabId: string) => ipcRenderer.send('evori:duplicate-tab', tabId),
  reloadTab: (tabId: string, ignoreCache = false) =>
    ipcRenderer.send('evori:reload-tab', { tabId, ignoreCache }),
  stopTab: (tabId: string) => ipcRenderer.send('evori:stop-tab', tabId),
  goBack: (tabId: string) => ipcRenderer.send('evori:go-back', tabId),
  goForward: (tabId: string) => ipcRenderer.send('evori:go-forward', tabId),
  toggleMuteTab: (tabId: string) => ipcRenderer.send('evori:toggle-mute', tabId),
  togglePinTab: (tabId: string) => ipcRenderer.send('evori:toggle-pin', tabId),
  renameTab: (tabId: string, customTitle: string) =>
    ipcRenderer.send('evori:rename-tab', { tabId, customTitle }),
  reorderTab: (tabId: string, toIndex: number, targetGroupId?: string | null) =>
    ipcRenderer.send('evori:reorder-tab', { tabId, toIndex, targetGroupId }),
  setKeepAwake: (tabId: string, keep: boolean) =>
    ipcRenderer.send('evori:set-keep-awake', { tabId, keep }),
  setTabZoom: (tabId: string, zoom: number) =>
    ipcRenderer.send('evori:set-zoom', { tabId, zoom }),
  openDevTools: (tabId: string) => ipcRenderer.send('evori:open-devtools', tabId),
  printPage: (tabId: string) => ipcRenderer.send('evori:print-page', tabId),
  exportPdf: (tabId: string) => ipcRenderer.invoke('evori:export-pdf', tabId),
  savePage: (tabId: string) => ipcRenderer.invoke('evori:save-page', tabId),
  openFile: () => ipcRenderer.invoke('evori:open-file'),
  openExternalLittle: (url: string) => ipcRenderer.send('evori:open-little', url),
  keepLittleInBrowser: () => ipcRenderer.send('evori:keep-little'),

  // Sidebar / Fold / Split View
  toggleFold: () => ipcRenderer.send('evori:toggle-fold'),
  splitTab: (tabId: string, otherTabId?: string) =>
    ipcRenderer.send('evori:split-tab', { tabId, otherTabId }),
  focusSplitPane: (tabId: string) => ipcRenderer.send('evori:focus-split-pane', tabId),
  setSplitRatios: (splitId: string, ratios: number[]) =>
    ipcRenderer.send('evori:set-split-ratios', { splitId, ratios }),
  swapSplit: (splitId: string) => ipcRenderer.send('evori:swap-split', splitId),
  evenSplit: (splitId: string) => ipcRenderer.send('evori:even-split', splitId),
  separateSplit: (tabId: string) => ipcRenderer.send('evori:separate-split', tabId),
  closeSplit: (splitId: string) => ipcRenderer.send('evori:close-split', splitId),

  // Tab Groups & Pin Folders
  createTabGroup: (name: string, tabId?: string) =>
    ipcRenderer.send('evori:create-tab-group', { name, tabId }),
  updateTabGroup: (group: Partial<TabGroup> & { id: string }) =>
    ipcRenderer.send('evori:update-tab-group', group),
  deleteTabGroup: (groupId: string) => ipcRenderer.send('evori:delete-tab-group', groupId),
  foldAllGroups: (collapsed: boolean) => ipcRenderer.send('evori:fold-all-groups', collapsed),

  // Peek & Side Panel & Floating Video
  openPeek: (url: string) => ipcRenderer.send('evori:open-peek', url),
  closePeek: () => ipcRenderer.send('evori:close-peek'),
  keepPeekAsTab: () => ipcRenderer.send('evori:keep-peek'),
  openSidePanel: (opts: { kind: 'site' | 'downloads' | 'extension'; url?: string; title?: string; extensionId?: string }) =>
    ipcRenderer.send('evori:open-side-panel', opts),
  closeSidePanel: () => ipcRenderer.send('evori:close-side-panel'),
  toggleFloatingVideo: (tabId: string) => ipcRenderer.send('evori:toggle-floating-video', tabId),

  // Find on Page
  findInPage: (needle: string, opts: { forward?: boolean; matchCase?: boolean; wholeWords?: boolean; findNext?: boolean }) =>
    ipcRenderer.send('evori:find-in-page', { needle, ...opts }),
  stopFindInPage: () => ipcRenderer.send('evori:stop-find'),

  // Reader, Curtain, Dusk, Shield
  toggleReaderMode: (tabId: string) => ipcRenderer.send('evori:toggle-reader', tabId),
  startCurtainPicker: (tabId: string) => ipcRenderer.send('evori:start-curtain', tabId),
  removeVeil: (host: string, selector: string) =>
    ipcRenderer.send('evori:remove-veil', { host, selector }),
  clearVeilsForHost: (host: string) => ipcRenderer.send('evori:clear-veils', host),
  toggleDuskSite: (host: string, dark: boolean) =>
    ipcRenderer.send('evori:toggle-dusk-site', { host, dark }),
  toggleDuskPaused: () => ipcRenderer.send('evori:toggle-dusk-paused'),
  setShieldPaused: (host: string, paused: boolean) =>
    ipcRenderer.send('evori:set-shield-paused', { host, paused }),
  addCustomFilter: (name: string, rulesText: string, url?: string) =>
    ipcRenderer.invoke('evori:add-custom-filter', { name, rulesText, url }),
  toggleCustomFilter: (id: string, enabled: boolean) =>
    ipcRenderer.send('evori:toggle-custom-filter', { id, enabled }),
  removeCustomFilter: (id: string) => ipcRenderer.send('evori:remove-custom-filter', id),

  // Omnibox Suggestions
  getSuggestions: (query: string, tabId?: string): Promise<SuggestionItem[]> =>
    ipcRenderer.invoke('evori:get-suggestions', { query, tabId }),
  executeCommand: (commandId: string) => ipcRenderer.send('evori:execute-command', commandId),

  // Spaces & Profiles
  selectSpace: (spaceId: string) => ipcRenderer.send('evori:select-space', spaceId),
  createSpace: (space: Omit<Space, 'id'>) => ipcRenderer.invoke('evori:create-space', space),
  updateSpace: (space: Space) => ipcRenderer.send('evori:update-space', space),
  deleteSpace: (spaceId: string) => ipcRenderer.send('evori:delete-space', spaceId),
  moveTabToSpace: (tabId: string, spaceId: string) =>
    ipcRenderer.send('evori:move-tab-to-space', { tabId, spaceId }),
  createProfile: (name: string) => ipcRenderer.invoke('evori:create-profile', name),
  openProfileWindow: (profileId: string) => ipcRenderer.send('evori:open-profile-window', profileId),
  deleteProfile: (profileId: string) => ipcRenderer.send('evori:delete-profile', profileId),

  // Bookmarks, History, Downloads, Archive
  toggleBookmarkForTab: (tabId: string) => ipcRenderer.send('evori:toggle-bookmark-tab', tabId),
  addBookmark: (node: Omit<BookmarkNode, 'id'>, parentId?: string) =>
    ipcRenderer.send('evori:add-bookmark', { node, parentId }),
  updateBookmark: (id: string, patch: Partial<BookmarkNode>) =>
    ipcRenderer.send('evori:update-bookmark', { id, patch }),
  deleteBookmark: (id: string) => ipcRenderer.send('evori:delete-bookmark', id),
  exportBookmarks: () => ipcRenderer.invoke('evori:export-bookmarks'),
  deleteHistoryEntry: (id: string) => ipcRenderer.send('evori:delete-history', id),
  clearHistory: (opts: HistoryClearRange | ClearHistoryOptions): Promise<ClearHistoryResult> =>
    ipcRenderer.invoke('evori:clear-history', opts),
  restoreArchivedTab: (id: string) => ipcRenderer.send('evori:restore-archived-tab', id),
  clearArchive: () => ipcRenderer.send('evori:clear-archive'),

  // Downloads
  pauseResumeDownload: (id: string) => ipcRenderer.send('evori:download-pause-resume', id),
  cancelDownload: (id: string) => ipcRenderer.send('evori:download-cancel', id),
  openDownload: (id: string) => ipcRenderer.send('evori:download-open', id),
  revealDownload: (id: string) => ipcRenderer.send('evori:download-reveal', id),
  removeDownload: (id: string) => ipcRenderer.send('evori:download-remove', id),
  clearDownloads: () => ipcRenderer.send('evori:download-clear'),

  // Passwords Vault
  saveCredential: (host: string, username: string, password: string) =>
    ipcRenderer.invoke('evori:save-credential', { host, username, password }),
  revealCredential: (id: string): Promise<string | null> =>
    ipcRenderer.invoke('evori:reveal-credential', id),
  deleteCredential: (id: string) => ipcRenderer.send('evori:delete-credential', id),
  fillCredentialInTab: (tabId: string, credentialId: string) =>
    ipcRenderer.send('evori:fill-credential', { tabId, credentialId }),

  // Permissions & Site Data
  clearSiteData: (host: string) => ipcRenderer.invoke('evori:clear-site-data', host),
  setPermission: (origin: string, permission: string, allowed: boolean) =>
    ipcRenderer.send('evori:set-permission', { origin, permission, allowed }),
  forgetPermissions: (origin?: string) => ipcRenderer.send('evori:forget-permissions', origin),

  // Preferences, Themes, Windows Integration
  updatePrefs: (patch: Partial<Preferences>) => ipcRenderer.send('evori:update-prefs', patch),
  chooseThemeImage: (): Promise<string | null> => ipcRenderer.invoke('evori:choose-theme-image'),
  chooseDownloadsFolder: (): Promise<string | null> =>
    ipcRenderer.invoke('evori:choose-downloads-folder'),
  setAsDefaultBrowser: (): Promise<boolean> => ipcRenderer.invoke('evori:set-default-browser'),
  copyText: (text: string, clean = false) => ipcRenderer.send('evori:copy-text', { text, clean }),

  // Importer
  detectBrowsers: () => ipcRenderer.invoke('evori:detect-browsers'),
  runImport: (opts: any) => ipcRenderer.invoke('evori:run-import', opts),
  importFile: () => ipcRenderer.invoke('evori:import-file'),

  // Extensions
  addUnpackedExtension: () => ipcRenderer.invoke('evori:ext-add-unpacked'),
  installExtensionUrl: (url: string) => ipcRenderer.invoke('evori:ext-install-url', url),
  toggleExtension: (id: string, enabled: boolean) =>
    ipcRenderer.send('evori:ext-toggle', { id, enabled }),
  pinExtension: (id: string, pinned: boolean) =>
    ipcRenderer.send('evori:ext-pin', { id, pinned }),
  reloadExtension: (id: string) => ipcRenderer.send('evori:ext-reload', id),
  removeExtension: (id: string) => ipcRenderer.send('evori:ext-remove', id),
  openExtensionPopup: (id: string) => ipcRenderer.send('evori:ext-popup', id),
};

contextBridge.exposeInMainWorld('evori', evoriApi);
export type EvoriApi = typeof evoriApi;
