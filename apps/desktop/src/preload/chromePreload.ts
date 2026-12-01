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

// Privileged IPC bridge exclusively for Surf Chrome UI renderer.
const surfApi = {
  // Initial load & subscriptions
  getInitialState: (): Promise<{ window: BrowserStateSnapshot; shared: AppSharedSnapshot }> =>
    ipcRenderer.invoke('surf:get-initial-state'),

  onWindowState: (cb: (state: BrowserStateSnapshot) => void) => {
    const handler = (_: Electron.IpcRendererEvent, state: BrowserStateSnapshot) => cb(state);
    ipcRenderer.on('surf:window-state', handler);
    return () => ipcRenderer.removeListener('surf:window-state', handler);
  },

  onSharedState: (cb: (shared: AppSharedSnapshot) => void) => {
    const handler = (_: Electron.IpcRendererEvent, shared: AppSharedSnapshot) => cb(shared);
    ipcRenderer.on('surf:shared-state', handler);
    return () => ipcRenderer.removeListener('surf:shared-state', handler);
  },

  onUiAction: (cb: (action: { type: string; payload?: any }) => void) => {
    const handler = (_: Electron.IpcRendererEvent, action: { type: string; payload?: any }) => cb(action);
    ipcRenderer.on('surf:ui-action', handler);
    return () => ipcRenderer.removeListener('surf:ui-action', handler);
  },

  // Window controls
  windowMinimize: () => ipcRenderer.send('surf:window-control', 'minimize'),
  windowMaximize: () => ipcRenderer.send('surf:window-control', 'maximize'),
  windowClose: () => ipcRenderer.send('surf:window-control', 'close'),
  newWindow: () => ipcRenderer.send('surf:new-window'),

  // Layout bounds reporting so WebContentsView aligns pixel-perfectly with the stage
  setStageBounds: (bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
    sidePanel?: { x: number; y: number; width: number; height: number } | null;
    peek?: { x: number; y: number; width: number; height: number } | null;
    overlayBlocking: boolean;
  }) => ipcRenderer.send('surf:set-stage-bounds', bounds),

  // Tabs & Navigation
  newTab: (opts?: { url?: string; foreground?: boolean; pinned?: boolean; shy?: boolean; groupId?: string }) =>
    ipcRenderer.invoke('surf:new-tab', opts),
  navigateTab: (tabId: string, input: string) =>
    ipcRenderer.invoke('surf:navigate-tab', { tabId, input }),
  selectTab: (tabId: string) => ipcRenderer.send('surf:select-tab', tabId),
  closeTab: (tabId: string) => ipcRenderer.send('surf:close-tab', tabId),
  closeOtherTabs: (tabId: string) => ipcRenderer.send('surf:close-other-tabs', tabId),
  closeTabsBelow: (tabId: string) => ipcRenderer.send('surf:close-tabs-below', tabId),
  reopenClosedTab: () => ipcRenderer.send('surf:reopen-closed-tab'),
  duplicateTab: (tabId: string) => ipcRenderer.send('surf:duplicate-tab', tabId),
  reloadTab: (tabId: string, ignoreCache = false) =>
    ipcRenderer.send('surf:reload-tab', { tabId, ignoreCache }),
  stopTab: (tabId: string) => ipcRenderer.send('surf:stop-tab', tabId),
  goBack: (tabId: string) => ipcRenderer.send('surf:go-back', tabId),
  goForward: (tabId: string) => ipcRenderer.send('surf:go-forward', tabId),
  toggleMuteTab: (tabId: string) => ipcRenderer.send('surf:toggle-mute', tabId),
  togglePinTab: (tabId: string) => ipcRenderer.send('surf:toggle-pin', tabId),
  renameTab: (tabId: string, customTitle: string) =>
    ipcRenderer.send('surf:rename-tab', { tabId, customTitle }),
  reorderTab: (tabId: string, toIndex: number, targetGroupId?: string | null) =>
    ipcRenderer.send('surf:reorder-tab', { tabId, toIndex, targetGroupId }),
  setKeepAwake: (tabId: string, keep: boolean) =>
    ipcRenderer.send('surf:set-keep-awake', { tabId, keep }),
  setTabZoom: (tabId: string, zoom: number) =>
    ipcRenderer.send('surf:set-zoom', { tabId, zoom }),
  openDevTools: (tabId: string) => ipcRenderer.send('surf:open-devtools', tabId),
  printPage: (tabId: string) => ipcRenderer.send('surf:print-page', tabId),
  exportPdf: (tabId: string) => ipcRenderer.invoke('surf:export-pdf', tabId),
  savePage: (tabId: string) => ipcRenderer.invoke('surf:save-page', tabId),
  openFile: () => ipcRenderer.invoke('surf:open-file'),
  openExternalLittle: (url: string) => ipcRenderer.send('surf:open-little', url),
  keepLittleInBrowser: () => ipcRenderer.send('surf:keep-little'),

  // Sidebar / Fold / Split View
  toggleFold: () => ipcRenderer.send('surf:toggle-fold'),
  splitTab: (tabId: string, otherTabId?: string) =>
    ipcRenderer.send('surf:split-tab', { tabId, otherTabId }),
  focusSplitPane: (tabId: string) => ipcRenderer.send('surf:focus-split-pane', tabId),
  setSplitRatios: (splitId: string, ratios: number[]) =>
    ipcRenderer.send('surf:set-split-ratios', { splitId, ratios }),
  swapSplit: (splitId: string) => ipcRenderer.send('surf:swap-split', splitId),
  evenSplit: (splitId: string) => ipcRenderer.send('surf:even-split', splitId),
  separateSplit: (tabId: string) => ipcRenderer.send('surf:separate-split', tabId),
  closeSplit: (splitId: string) => ipcRenderer.send('surf:close-split', splitId),

  // Tab Groups & Pin Folders
  createTabGroup: (name: string, tabId?: string) =>
    ipcRenderer.send('surf:create-tab-group', { name, tabId }),
  updateTabGroup: (group: Partial<TabGroup> & { id: string }) =>
    ipcRenderer.send('surf:update-tab-group', group),
  deleteTabGroup: (groupId: string) => ipcRenderer.send('surf:delete-tab-group', groupId),
  foldAllGroups: (collapsed: boolean) => ipcRenderer.send('surf:fold-all-groups', collapsed),

  // Peek & Side Panel & Floating Video
  openPeek: (url: string) => ipcRenderer.send('surf:open-peek', url),
  closePeek: () => ipcRenderer.send('surf:close-peek'),
  keepPeekAsTab: () => ipcRenderer.send('surf:keep-peek'),
  openSidePanel: (opts: { kind: 'site' | 'downloads' | 'extension'; url?: string; title?: string; extensionId?: string }) =>
    ipcRenderer.send('surf:open-side-panel', opts),
  closeSidePanel: () => ipcRenderer.send('surf:close-side-panel'),
  toggleFloatingVideo: (tabId: string) => ipcRenderer.send('surf:toggle-floating-video', tabId),

  // Find on Page
  findInPage: (needle: string, opts: { forward?: boolean; matchCase?: boolean; wholeWords?: boolean; findNext?: boolean }) =>
    ipcRenderer.send('surf:find-in-page', { needle, ...opts }),
  stopFindInPage: () => ipcRenderer.send('surf:stop-find'),

  // Reader, Curtain, Dusk, Shield
  toggleReaderMode: (tabId: string) => ipcRenderer.send('surf:toggle-reader', tabId),
  startCurtainPicker: (tabId: string) => ipcRenderer.send('surf:start-curtain', tabId),
  removeVeil: (host: string, selector: string) =>
    ipcRenderer.send('surf:remove-veil', { host, selector }),
  clearVeilsForHost: (host: string) => ipcRenderer.send('surf:clear-veils', host),
  toggleDuskSite: (host: string, dark: boolean) =>
    ipcRenderer.send('surf:toggle-dusk-site', { host, dark }),
  toggleDuskPaused: () => ipcRenderer.send('surf:toggle-dusk-paused'),
  setShieldPaused: (host: string, paused: boolean) =>
    ipcRenderer.send('surf:set-shield-paused', { host, paused }),
  addCustomFilter: (name: string, rulesText: string, url?: string) =>
    ipcRenderer.invoke('surf:add-custom-filter', { name, rulesText, url }),
  toggleCustomFilter: (id: string, enabled: boolean) =>
    ipcRenderer.send('surf:toggle-custom-filter', { id, enabled }),
  removeCustomFilter: (id: string) => ipcRenderer.send('surf:remove-custom-filter', id),

  // Omnibox Suggestions
  getSuggestions: (query: string, tabId?: string): Promise<SuggestionItem[]> =>
    ipcRenderer.invoke('surf:get-suggestions', { query, tabId }),
  executeCommand: (commandId: string) => ipcRenderer.send('surf:execute-command', commandId),

  // Spaces & Profiles
  selectSpace: (spaceId: string) => ipcRenderer.send('surf:select-space', spaceId),
  createSpace: (space: Omit<Space, 'id'>) => ipcRenderer.invoke('surf:create-space', space),
  updateSpace: (space: Space) => ipcRenderer.send('surf:update-space', space),
  deleteSpace: (spaceId: string) => ipcRenderer.send('surf:delete-space', spaceId),
  moveTabToSpace: (tabId: string, spaceId: string) =>
    ipcRenderer.send('surf:move-tab-to-space', { tabId, spaceId }),
  createProfile: (name: string) => ipcRenderer.invoke('surf:create-profile', name),
  openProfileWindow: (profileId: string) => ipcRenderer.send('surf:open-profile-window', profileId),
  deleteProfile: (profileId: string) => ipcRenderer.send('surf:delete-profile', profileId),

  // Bookmarks, History, Downloads, Archive
  toggleBookmarkForTab: (tabId: string) => ipcRenderer.send('surf:toggle-bookmark-tab', tabId),
  addBookmark: (node: Omit<BookmarkNode, 'id'>, parentId?: string) =>
    ipcRenderer.send('surf:add-bookmark', { node, parentId }),
  updateBookmark: (id: string, patch: Partial<BookmarkNode>) =>
    ipcRenderer.send('surf:update-bookmark', { id, patch }),
  deleteBookmark: (id: string) => ipcRenderer.send('surf:delete-bookmark', id),
  exportBookmarks: () => ipcRenderer.invoke('surf:export-bookmarks'),
  deleteHistoryEntry: (id: string) => ipcRenderer.send('surf:delete-history', id),
  clearHistory: (opts: HistoryClearRange | ClearHistoryOptions): Promise<ClearHistoryResult> =>
    ipcRenderer.invoke('surf:clear-history', opts),
  restoreArchivedTab: (id: string) => ipcRenderer.send('surf:restore-archived-tab', id),
  clearArchive: () => ipcRenderer.send('surf:clear-archive'),

  // Downloads
  pauseResumeDownload: (id: string) => ipcRenderer.send('surf:download-pause-resume', id),
  cancelDownload: (id: string) => ipcRenderer.send('surf:download-cancel', id),
  openDownload: (id: string) => ipcRenderer.send('surf:download-open', id),
  revealDownload: (id: string) => ipcRenderer.send('surf:download-reveal', id),
  removeDownload: (id: string) => ipcRenderer.send('surf:download-remove', id),
  clearDownloads: () => ipcRenderer.send('surf:download-clear'),

  // Passwords Vault
  saveCredential: (host: string, username: string, password: string) =>
    ipcRenderer.invoke('surf:save-credential', { host, username, password }),
  revealCredential: (id: string): Promise<string | null> =>
    ipcRenderer.invoke('surf:reveal-credential', id),
  deleteCredential: (id: string) => ipcRenderer.send('surf:delete-credential', id),
  fillCredentialInTab: (tabId: string, credentialId: string) =>
    ipcRenderer.send('surf:fill-credential', { tabId, credentialId }),

  // Permissions & Site Data
  clearSiteData: (host: string) => ipcRenderer.invoke('surf:clear-site-data', host),
  setPermission: (origin: string, permission: string, allowed: boolean) =>
    ipcRenderer.send('surf:set-permission', { origin, permission, allowed }),
  forgetPermissions: (origin?: string) => ipcRenderer.send('surf:forget-permissions', origin),

  // Preferences, Themes, Windows Integration
  updatePrefs: (patch: Partial<Preferences>) => ipcRenderer.send('surf:update-prefs', patch),
  chooseThemeImage: (): Promise<string | null> => ipcRenderer.invoke('surf:choose-theme-image'),
  chooseDownloadsFolder: (): Promise<string | null> =>
    ipcRenderer.invoke('surf:choose-downloads-folder'),
  setAsDefaultBrowser: (): Promise<boolean> => ipcRenderer.invoke('surf:set-default-browser'),
  copyText: (text: string, clean = false) => ipcRenderer.send('surf:copy-text', { text, clean }),

  // Importer
  detectBrowsers: () => ipcRenderer.invoke('surf:detect-browsers'),
  runImport: (opts: any) => ipcRenderer.invoke('surf:run-import', opts),
  importFile: () => ipcRenderer.invoke('surf:import-file'),

  // Extensions
  addUnpackedExtension: () => ipcRenderer.invoke('surf:ext-add-unpacked'),
  installExtensionUrl: (url: string) => ipcRenderer.invoke('surf:ext-install-url', url),
  toggleExtension: (id: string, enabled: boolean) =>
    ipcRenderer.send('surf:ext-toggle', { id, enabled }),
  pinExtension: (id: string, pinned: boolean) =>
    ipcRenderer.send('surf:ext-pin', { id, pinned }),
  reloadExtension: (id: string) => ipcRenderer.send('surf:ext-reload', id),
  removeExtension: (id: string) => ipcRenderer.send('surf:ext-remove', id),
  openExtensionPopup: (id: string) => ipcRenderer.send('surf:ext-popup', id),
};

contextBridge.exposeInMainWorld('surf', surfApi);
export type SurfApi = typeof surfApi;
