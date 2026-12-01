import { BrowserWindow, clipboard, ipcMain } from 'electron';
import { ClearHistoryOptions, HistoryClearRange } from '../shared/types';
import { cleanTrackingUrl } from '../shared/address';
import { browserManager } from './browserManager';
import { downloadsManager } from './downloadsManager';
import { extensionsManager } from './extensionsManager';
import {
  detectInstalledBrowsers,
  importFromHtmlOrCsvFile,
  runBrowserImport,
} from './importer';
import { shieldEngine } from './shield';
import { vault } from './vault';

function winIdFromEvent(event: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent): number | null {
  const win = BrowserWindow.fromWebContents(event.sender);
  return win ? win.id : null;
}

export function registerIpcHandlers() {
  ipcMain.handle('surf:get-initial-state', (event) => {
    const winId = winIdFromEvent(event);
    if (!winId) return null;
    return {
      window: browserManager.getWindowSnapshot(winId),
      shared: browserManager.getSharedSnapshot(),
    };
  });

  ipcMain.on('surf:window-control', (event, action: string) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return;
    if (action === 'minimize') win.minimize();
    else if (action === 'maximize') {
      if (win.isMaximized()) win.unmaximize();
      else win.maximize();
    } else if (action === 'close') win.close();
  });

  ipcMain.on('surf:new-window', () => {
    browserManager.createWindow();
  });

  ipcMain.on('surf:set-stage-bounds', (event, bounds) => {
    const winId = winIdFromEvent(event);
    if (winId) browserManager.setStageBounds(winId, bounds);
  });

  // Tabs & Navigation
  ipcMain.handle('surf:new-tab', (event, opts) => {
    const winId = winIdFromEvent(event);
    return winId ? browserManager.newTab(winId, opts) : null;
  });

  ipcMain.handle('surf:navigate-tab', (event, { tabId, input }) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string' && typeof input === 'string') {
      return browserManager.navigateTab(winId, tabId, input);
    }
  });

  ipcMain.on('surf:select-tab', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.selectTab(winId, tabId);
  });

  ipcMain.on('surf:close-tab', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.closeTab(winId, tabId);
  });

  ipcMain.on('surf:close-other-tabs', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.closeOtherTabs(winId, tabId);
  });

  ipcMain.on('surf:close-tabs-below', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.closeTabsBelow(winId, tabId);
  });

  ipcMain.on('surf:reopen-closed-tab', (event) => {
    const winId = winIdFromEvent(event);
    if (winId) browserManager.reopenClosedTab(winId);
  });

  ipcMain.on('surf:duplicate-tab', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.duplicateTab(winId, tabId);
  });

  ipcMain.on('surf:reload-tab', (event, { tabId, ignoreCache }) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.reloadTab(winId, tabId, Boolean(ignoreCache));
  });

  ipcMain.on('surf:stop-tab', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.stopTab(winId, tabId);
  });

  ipcMain.on('surf:go-back', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.goBack(winId, tabId);
  });

  ipcMain.on('surf:go-forward', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.goForward(winId, tabId);
  });

  ipcMain.on('surf:toggle-mute', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.toggleMuteTab(winId, tabId);
  });

  ipcMain.on('surf:toggle-pin', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.togglePinTab(winId, tabId);
  });

  ipcMain.on('surf:rename-tab', (event, { tabId, customTitle }) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.renameTab(winId, tabId, String(customTitle || ''));
  });

  ipcMain.on('surf:reorder-tab', (event, { tabId, toIndex, targetGroupId }) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string' && typeof toIndex === 'number') {
      browserManager.reorderTab(winId, tabId, toIndex, targetGroupId);
    }
  });

  ipcMain.on('surf:set-keep-awake', (event, { tabId, keep }) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.setKeepAwake(winId, tabId, Boolean(keep));
  });

  ipcMain.on('surf:set-zoom', (event, { tabId, zoom }) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string' && typeof zoom === 'number') {
      browserManager.setTabZoom(winId, tabId, zoom);
    }
  });

  ipcMain.on('surf:open-devtools', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.openDevTools(winId, tabId);
  });

  ipcMain.on('surf:print-page', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.printPage(winId, tabId);
  });

  ipcMain.handle('surf:export-pdf', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    return winId && typeof tabId === 'string' ? browserManager.exportPdf(winId, tabId) : false;
  });

  ipcMain.handle('surf:save-page', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    return winId && typeof tabId === 'string' ? browserManager.savePage(winId, tabId) : false;
  });

  ipcMain.handle('surf:open-file', (event) => {
    const winId = winIdFromEvent(event);
    if (winId) return browserManager.openFileInTab(winId);
  });

  ipcMain.on('surf:open-little', (event, url: string) => {
    const winId = winIdFromEvent(event);
    if (!winId || typeof url !== 'string') return;
    const snap = browserManager.getWindowSnapshot(winId);
    if (snap) browserManager.openLittleWindow(snap.profileId, snap.spaceId, url);
  });

  ipcMain.on('surf:keep-little', (event) => {
    const winId = winIdFromEvent(event);
    if (winId) browserManager.keepLittleInBrowser(winId);
  });

  // Sidebar / Fold / Split View
  ipcMain.on('surf:toggle-fold', (event) => {
    const winId = winIdFromEvent(event);
    if (winId) browserManager.toggleFold(winId);
  });

  ipcMain.on('surf:split-tab', (event, { tabId, otherTabId }) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.splitTab(winId, tabId, otherTabId);
  });

  ipcMain.on('surf:focus-split-pane', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.focusSplitPane(winId, tabId);
  });

  ipcMain.on('surf:set-split-ratios', (event, { splitId, ratios }) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof splitId === 'string' && Array.isArray(ratios)) {
      browserManager.setSplitRatios(winId, splitId, ratios);
    }
  });

  ipcMain.on('surf:swap-split', (event, splitId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof splitId === 'string') browserManager.swapSplit(winId, splitId);
  });

  ipcMain.on('surf:even-split', (event, splitId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof splitId === 'string') browserManager.evenSplit(winId, splitId);
  });

  ipcMain.on('surf:separate-split', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.separateSplit(winId, tabId);
  });

  ipcMain.on('surf:close-split', (event, splitId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof splitId === 'string') browserManager.closeSplit(winId, splitId);
  });

  // Tab Groups
  ipcMain.on('surf:create-tab-group', (event, { name, tabId }) => {
    const winId = winIdFromEvent(event);
    if (winId) browserManager.createTabGroup(winId, String(name || 'Group'), tabId);
  });

  ipcMain.on('surf:update-tab-group', (event, patch) => {
    const winId = winIdFromEvent(event);
    if (winId && patch?.id) browserManager.updateTabGroup(winId, patch);
  });

  ipcMain.on('surf:delete-tab-group', (event, groupId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof groupId === 'string') browserManager.deleteTabGroup(winId, groupId);
  });

  ipcMain.on('surf:fold-all-groups', (event, collapsed: boolean) => {
    const winId = winIdFromEvent(event);
    if (winId) browserManager.foldAllGroups(winId, Boolean(collapsed));
  });

  // Peek, Side Panel, Floating Video
  ipcMain.on('surf:open-peek', (event, url: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof url === 'string' && /^https?:\/\//i.test(url)) {
      browserManager.openPeek(winId, url);
    }
  });

  ipcMain.on('surf:close-peek', (event) => {
    const winId = winIdFromEvent(event);
    if (winId) browserManager.closePeek(winId);
  });

  ipcMain.on('surf:keep-peek', (event) => {
    const winId = winIdFromEvent(event);
    if (winId) browserManager.keepPeekAsTab(winId);
  });

  ipcMain.on('surf:open-side-panel', (event, opts) => {
    const winId = winIdFromEvent(event);
    if (winId && opts) browserManager.openSidePanel(winId, opts);
  });

  ipcMain.on('surf:close-side-panel', (event) => {
    const winId = winIdFromEvent(event);
    if (winId) browserManager.closeSidePanel(winId);
  });

  ipcMain.on('surf:toggle-floating-video', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.toggleFloatingVideo(winId, tabId);
  });

  // Find
  ipcMain.on('surf:find-in-page', (event, opts) => {
    const winId = winIdFromEvent(event);
    if (winId && opts) browserManager.findInPage(winId, opts);
  });

  ipcMain.on('surf:stop-find', (event) => {
    const winId = winIdFromEvent(event);
    if (winId) browserManager.stopFind(winId);
  });

  // Reader, Curtain, Dusk, Shield
  ipcMain.on('surf:toggle-reader', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') void browserManager.toggleReaderMode(winId, tabId);
  });

  ipcMain.on('surf:start-curtain', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') void browserManager.startCurtainPicker(winId, tabId);
  });

  ipcMain.on('surf:remove-veil', (_event, { host, selector }) => {
    if (typeof host === 'string' && typeof selector === 'string') {
      browserManager.removeVeil(host, selector);
    }
  });

  ipcMain.on('surf:clear-veils', (_event, host: string) => {
    if (typeof host === 'string') browserManager.clearVeilsForHost(host);
  });

  ipcMain.on('surf:toggle-dusk-site', (_event, { host, dark }) => {
    if (typeof host === 'string') browserManager.toggleDuskSite(host, Boolean(dark));
  });

  ipcMain.on('surf:toggle-dusk-paused', () => {
    browserManager.toggleDuskPaused();
  });

  ipcMain.on('surf:set-shield-paused', (_event, { host, paused }) => {
    if (typeof host === 'string') {
      shieldEngine.setPaused(host, Boolean(paused));
      browserManager.broadcastShared();
    }
  });

  ipcMain.handle('surf:add-custom-filter', (_event, { name, rulesText, url }) => {
    const entry = shieldEngine.addCustomList(String(name || ''), String(rulesText || ''), url);
    browserManager.broadcastShared();
    return entry;
  });

  ipcMain.on('surf:toggle-custom-filter', (_event, { id, enabled }) => {
    shieldEngine.toggleCustomList(String(id), Boolean(enabled));
    browserManager.broadcastShared();
  });

  ipcMain.on('surf:remove-custom-filter', (_event, id: string) => {
    shieldEngine.removeCustomList(String(id));
    browserManager.broadcastShared();
  });

  // Omnibox
  ipcMain.handle('surf:get-suggestions', (event, { query, tabId }) => {
    const winId = winIdFromEvent(event);
    return winId ? browserManager.getSuggestions(winId, String(query || ''), tabId) : [];
  });

  ipcMain.on('surf:execute-command', (event, commandId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof commandId === 'string') browserManager.executeCommand(winId, commandId);
  });

  // Spaces & Profiles
  ipcMain.on('surf:select-space', (event, spaceId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof spaceId === 'string') browserManager.selectSpace(winId, spaceId);
  });

  ipcMain.handle('surf:create-space', (event, space) => {
    const winId = winIdFromEvent(event);
    return winId ? browserManager.createSpace(winId, space) : null;
  });

  ipcMain.on('surf:update-space', (_event, space) => {
    if (space?.id) browserManager.updateSpace(space);
  });

  ipcMain.on('surf:delete-space', (_event, spaceId: string) => {
    if (typeof spaceId === 'string') browserManager.deleteSpace(spaceId);
  });

  ipcMain.on('surf:move-tab-to-space', (event, { tabId, spaceId }) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string' && typeof spaceId === 'string') {
      browserManager.moveTabToSpace(winId, tabId, spaceId);
    }
  });

  ipcMain.handle('surf:create-profile', (_event, name: string) => {
    return browserManager.createProfile(String(name || 'Profile'));
  });

  ipcMain.on('surf:open-profile-window', (_event, profileId: string) => {
    if (typeof profileId === 'string') browserManager.openProfileWindow(profileId);
  });

  ipcMain.on('surf:delete-profile', (_event, profileId: string) => {
    if (typeof profileId === 'string') browserManager.deleteProfile(profileId);
  });

  // Bookmarks, History, Archive
  ipcMain.on('surf:toggle-bookmark-tab', (event, tabId: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string') browserManager.toggleBookmarkForTab(winId, tabId);
  });

  ipcMain.on('surf:add-bookmark', (event, { node, parentId }) => {
    const winId = winIdFromEvent(event);
    const snap = winId ? browserManager.getWindowSnapshot(winId) : null;
    if (snap && node) browserManager.addBookmark(snap.profileId, node, parentId);
  });

  ipcMain.on('surf:update-bookmark', (event, { id, patch }) => {
    const winId = winIdFromEvent(event);
    const snap = winId ? browserManager.getWindowSnapshot(winId) : null;
    if (snap && typeof id === 'string') browserManager.updateBookmark(snap.profileId, id, patch);
  });

  ipcMain.on('surf:delete-bookmark', (event, id: string) => {
    const winId = winIdFromEvent(event);
    const snap = winId ? browserManager.getWindowSnapshot(winId) : null;
    if (snap && typeof id === 'string') browserManager.deleteBookmark(snap.profileId, id);
  });

  ipcMain.handle('surf:export-bookmarks', (event) => {
    const winId = winIdFromEvent(event);
    const snap = winId ? browserManager.getWindowSnapshot(winId) : null;
    return snap ? browserManager.exportBookmarks(snap.profileId) : false;
  });

  ipcMain.on('surf:delete-history', (_event, id: string) => {
    if (typeof id === 'string') browserManager.deleteHistoryEntry(id);
  });

  ipcMain.handle('surf:clear-history', (_event, raw: HistoryClearRange | ClearHistoryOptions) => {
    const validRanges = new Set<HistoryClearRange>(['hour', '24hours', '7days', 'today', 'all']);
    if (typeof raw === 'string') {
      const range: HistoryClearRange = validRanges.has(raw) ? raw : 'hour';
      return browserManager.clearHistory(range);
    }
    if (raw && typeof raw === 'object') {
      const range: HistoryClearRange = validRanges.has(raw.range) ? raw.range : 'hour';
      return browserManager.clearHistory({
        range,
        includeVisitedUrls: raw.includeVisitedUrls !== false,
        includeSearchHistory: raw.includeSearchHistory !== false,
        profileId: typeof raw.profileId === 'string' ? raw.profileId : undefined,
      });
    }
    return { removedUrls: 0, removedSearches: 0 };
  });

  ipcMain.on('surf:restore-archived-tab', (event, id: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof id === 'string') browserManager.restoreArchivedTab(winId, id);
  });

  ipcMain.on('surf:clear-archive', () => {
    browserManager.clearArchive();
  });

  // Downloads
  ipcMain.on('surf:download-pause-resume', (_event, id: string) => downloadsManager.pauseOrResume(id));
  ipcMain.on('surf:download-cancel', (_event, id: string) => downloadsManager.cancel(id));
  ipcMain.on('surf:download-open', (_event, id: string) => downloadsManager.openFile(id));
  ipcMain.on('surf:download-reveal', (_event, id: string) => downloadsManager.revealInExplorer(id));
  ipcMain.on('surf:download-remove', (_event, id: string) => downloadsManager.remove(id));
  ipcMain.on('surf:download-clear', () => downloadsManager.clearAll());

  // Vault
  ipcMain.handle('surf:save-credential', (_event, { host, username, password }) => {
    const entry = vault.saveCredential(String(host || ''), String(username || ''), String(password || ''));
    browserManager.broadcastShared();
    return entry;
  });

  ipcMain.handle('surf:reveal-credential', (_event, id: string) => vault.reveal(String(id || '')));

  ipcMain.on('surf:delete-credential', (_event, id: string) => {
    vault.deleteCredential(String(id || ''));
    browserManager.broadcastShared();
  });

  ipcMain.on('surf:fill-credential', (event, { tabId, credentialId }) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof tabId === 'string' && typeof credentialId === 'string') {
      void browserManager.fillCredentialInTab(winId, tabId, credentialId);
    }
  });

  // Permissions & Site Data
  ipcMain.handle('surf:clear-site-data', (event, host: string) => {
    const winId = winIdFromEvent(event);
    if (winId && typeof host === 'string') return browserManager.clearSiteData(winId, host);
  });

  ipcMain.on('surf:set-permission', (_event, { origin, permission, allowed }) => {
    browserManager.setPermission(String(origin), String(permission), Boolean(allowed));
  });

  ipcMain.on('surf:forget-permissions', (_event, origin?: string) => {
    browserManager.forgetPermissions(origin);
  });

  // Preferences & Windows Integration
  ipcMain.on('surf:update-prefs', (_event, patch) => {
    if (patch && typeof patch === 'object') browserManager.updatePreferences(patch);
  });

  ipcMain.handle('surf:choose-theme-image', (event) => {
    const winId = winIdFromEvent(event);
    return winId ? browserManager.chooseThemeImage(winId) : null;
  });

  ipcMain.handle('surf:choose-downloads-folder', (event) => {
    const winId = winIdFromEvent(event);
    return winId ? browserManager.chooseDownloadsFolder(winId) : null;
  });

  ipcMain.handle('surf:set-default-browser', () => browserManager.setAsDefaultBrowser());

  ipcMain.on('surf:copy-text', (_event, { text, clean }) => {
    if (typeof text !== 'string') return;
    clipboard.writeText(clean ? cleanTrackingUrl(text) : text);
  });

  // Importer
  ipcMain.handle('surf:detect-browsers', () => detectInstalledBrowsers());

  ipcMain.handle('surf:run-import', (event, opts) => {
    const winId = winIdFromEvent(event);
    const snap = winId ? browserManager.getWindowSnapshot(winId) : null;
    if (!snap) return null;
    return runBrowserImport({
      ...opts,
      profileId: snap.profileId,
      mergeBookmarks: (nodes) => browserManager.mergeBookmarks(snap.profileId, nodes),
      mergeHistory: (entries) => browserManager.mergeHistory(entries),
    });
  });

  ipcMain.handle('surf:import-file', (event) => {
    const winId = winIdFromEvent(event);
    const snap = winId ? browserManager.getWindowSnapshot(winId) : null;
    if (!snap) return null;
    return importFromHtmlOrCsvFile({
      mergeBookmarks: (nodes) => browserManager.mergeBookmarks(snap.profileId, nodes),
    });
  });

  // Extensions
  ipcMain.handle('surf:ext-add-unpacked', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? undefined;
    const ext = await extensionsManager.addUnpacked(win);
    browserManager.broadcastShared();
    return ext;
  });

  ipcMain.handle('surf:ext-install-url', async (_event, url: string) => {
    const ext = await extensionsManager.installFromStoreUrl(String(url || ''));
    browserManager.broadcastShared();
    return ext;
  });

  ipcMain.on('surf:ext-toggle', async (_event, { id, enabled }) => {
    await extensionsManager.setEnabled(String(id), Boolean(enabled));
    browserManager.broadcastShared();
  });

  ipcMain.on('surf:ext-pin', (_event, { id, pinned }) => {
    extensionsManager.setPinned(String(id), Boolean(pinned));
    browserManager.broadcastShared();
  });

  ipcMain.on('surf:ext-reload', async (_event, id: string) => {
    await extensionsManager.reload(String(id));
    browserManager.broadcastShared();
  });

  ipcMain.on('surf:ext-remove', async (_event, id: string) => {
    await extensionsManager.remove(String(id));
    browserManager.broadcastShared();
  });

  ipcMain.on('surf:ext-popup', (_event, id: string) => {
    extensionsManager.openPopup(String(id));
  });

  // Web Preload Relays (untrusted web tabs -> validated main handlers)
  ipcMain.on('web:link-hover', (event, href: string) => {
    if (typeof href === 'string') browserManager.handleWebLinkHover(event.sender.id, href.slice(0, 2048));
  });

  ipcMain.on('web:modified-link-click', (event, payload) => {
    if (payload && typeof payload.url === 'string') {
      browserManager.handleModifiedLinkClick(event.sender.id, payload);
    }
  });

  ipcMain.on('web:curtain-picked', (event, detail) => {
    if (detail && typeof detail.selector === 'string') {
      browserManager.addVeilForWebContents(event.sender.id, {
        selector: detail.selector.slice(0, 500),
        label: String(detail.label || 'Element').slice(0, 120),
        note: detail.note ? String(detail.note).slice(0, 40) : undefined,
      });
    }
  });

  ipcMain.on('web:form-login-submitted', (event, data) => {
    if (data && typeof data.host === 'string' && typeof data.username === 'string' && typeof data.password === 'string') {
      browserManager.handleFormLoginSubmitted(event.sender.id, data);
    }
  });

  ipcMain.on('web:login-field-focused', (event, data) => {
    if (data && typeof data.host === 'string') {
      browserManager.handleLoginFieldFocused(event.sender.id, data);
    }
  });

  ipcMain.on('web:escape-pressed', (event) => {
    browserManager.handleWebEscape(event.sender.id);
  });
}
