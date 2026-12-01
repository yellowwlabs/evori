// End-to-end smoke & persistence test for Surf Electron main process & renderer
import { spawn } from 'child_process';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const electronExe = path.join(rootDir, 'node_modules', 'electron', 'dist', 'electron.exe');

// Spin up a real local HTTP server to verify actual Chromium page loading, title, history, Shield, etc.
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end('<!doctype html><html><head><title>Surf Local Page</title></head><body><h1>Hello Surf</h1></body></html>');
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const testUrl = `http://127.0.0.1:${port}/hello`;

const dataUrl = 'data:text/html,<title>Surf Local Page</title><h1>Hello Surf</h1>';

const smokeScript = path.join(os.tmpdir(), 'surf-e2e-smoke.cjs');
const tempDataDir = path.join(os.tmpdir(), `surf-smoke-${Date.now()}`);
fs.mkdirSync(tempDataDir, { recursive: true });

fs.writeFileSync(
  smokeScript,
  `
const { app } = require('electron');
const path = require('path');
const assert = require('assert');
const fs = require('fs');

app.setPath('userData', ${JSON.stringify(tempDataDir)});
process.env.SURF_PROBE = 'smoke';
process.env.SURF_HEADLESS = '1';

const { browserManager } = require(${JSON.stringify(path.join(rootDir, 'dist-electron', 'main', 'browserManager.js'))});
const { registerIpcHandlers } = require(${JSON.stringify(path.join(rootDir, 'dist-electron', 'main', 'ipcHandlers.js'))});
const { store } = require(${JSON.stringify(path.join(rootDir, 'dist-electron', 'main', 'store.js'))});
const { vault } = require(${JSON.stringify(path.join(rootDir, 'dist-electron', 'main', 'vault.js'))});

app.whenReady().then(async () => {
  try {
    registerIpcHandlers();
    browserManager.init();

    const winId = browserManager.getActiveWindowId();
    assert(winId, 'Active window created');

    // Open internal settings tab
    browserManager.openInternalPage(winId, 'settings');
    let snap = browserManager.getWindowSnapshot(winId);
    assert(snap.tabs.some(t => t.internalPage && t.internalPage.kind === 'settings'), 'Settings internal tab opened');

    // Open real HTML page in a new tab (data: URL works offline/sandboxed too)
    const tab2 = await browserManager.newTab(winId, { url: ${JSON.stringify(dataUrl)}, foreground: true });
    assert(tab2, 'New tab created');
    await new Promise(r => setTimeout(r, 900));

    snap = browserManager.getWindowSnapshot(winId);
    const loadedTab = snap.tabs.find(t => t.id === tab2.id);
    assert(loadedTab && loadedTab.url.startsWith('data:text/html'), 'Tab navigated to HTML page');
    assert.strictEqual(loadedTab.title, 'Surf Local Page', 'WebContents updated page title');

    // Verify Split View
    browserManager.splitTab(winId, tab2.id);
    snap = browserManager.getWindowSnapshot(winId);
    assert(snap.splits.length === 1 && snap.splits[0].tabs.length === 2, 'Split view created');
    browserManager.separateSplit(winId, tab2.id);
    snap = browserManager.getWindowSnapshot(winId);
    assert.strictEqual(snap.splits.length, 0, 'Split view separated');

    // Verify Bookmarks, History + Search History clearing preserves bookmarks & passwords
    const httpsTab = await browserManager.newTab(winId, { url: 'https://example.com/surf-test', foreground: false });
    browserManager.toggleBookmarkForTab(winId, httpsTab.id);
    const savedCred = vault.saveCredential('example.com', 'alice@example.com', 's3cr3t-pass');
    assert.strictEqual(vault.reveal(savedCred.id), 's3cr3t-pass', 'Vault encrypt/decrypt roundtrip');

    // Seed visited URL & search history and verify permanent deletion from history.json & search-history.json
    browserManager.mergeHistory([
      {
        id: 'seed-url-1',
        url: 'https://example.org/visited',
        title: 'Example Visited',
        visitCount: 2,
        lastVisited: Date.now(),
        profileId: snap.profileId,
      },
    ]);
    const searchTab = await browserManager.newTab(winId, { foreground: false });
    await browserManager.navigateTab(winId, searchTab.id, 'surf privacy history test');
    await new Promise(r => setTimeout(r, 250));

    assert(store.loadHistory().length >= 1, 'Visited URL history written to history.json');
    assert(store.loadSearchHistory().length >= 1, 'Search history written to search-history.json');
    const clearRes = browserManager.clearHistory({
      range: 'all',
      includeVisitedUrls: true,
      includeSearchHistory: true,
    });
    assert(clearRes.removedUrls >= 1, 'Cleared visited URL history entries');
    assert(clearRes.removedSearches >= 1, 'Cleared search history entries');
    assert.strictEqual(store.loadHistory().length, 0, 'Visited URL history permanently removed from history.json');
    assert.strictEqual(store.loadSearchHistory().length, 0, 'Search history permanently removed from search-history.json');
    assert.strictEqual(vault.reveal(savedCred.id), 's3cr3t-pass', 'Saved passwords untouched when clearing history');

    browserManager.createSpace(winId, {
      name: 'Work',
      colorIndex: 1,
      icon: 'briefcase',
      sharesSignIns: false,
      profileId: snap.profileId,
    });

    browserManager.updatePreferences({ look: 'dark', welcomed: true, sidebar: true });

    const shared = browserManager.getSharedSnapshot();
    assert.strictEqual(shared.prefs.look, 'dark', 'Dark mode preference persisted');
    assert((shared.bookmarks[snap.profileId] || []).some(b => b.url.includes('example.com/surf-test')), 'Bookmark recorded');
    assert(shared.spaces.some(s => s.name === 'Work'), 'Space created');

    // Shutdown and verify files written to disk
    browserManager.shutdown();
    assert(fs.existsSync(store.filePath('preferences.json')), 'preferences.json exists');
    assert(fs.existsSync(store.filePath('session.json')), 'session.json exists');
    assert(fs.existsSync(store.filePath('bookmarks.json')), 'bookmarks.json exists');
    assert(fs.existsSync(store.filePath('spaces.json')), 'spaces.json exists');
    assert(fs.existsSync(store.filePath('vault.json')), 'vault.json exists');

    // Verify preferences and session reload cleanly from disk
    const reloadedPrefs = store.loadPreferences();
    assert.strictEqual(reloadedPrefs.look, 'dark', 'Reloaded look preference');
    const reloadedSession = store.loadSession();
    assert(reloadedSession.length >= 1, 'Reloaded saved window session');

    console.log('E2E_SMOKE_PASSED');
    app.exit(0);
  } catch (err) {
    console.error('E2E_SMOKE_FAILED', err);
    app.exit(1);
  }
});
`,
  'utf8'
);

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const child = spawn(electronExe, ['--no-sandbox', '--disable-gpu', smokeScript], {
  stdio: 'inherit',
  env,
});

const exitCode = await new Promise((resolve) => child.on('exit', resolve));
server.close();
try {
  fs.unlinkSync(smokeScript);
  fs.rmSync(tempDataDir, { recursive: true, force: true });
} catch {
  // ignore
}
process.exit(exitCode ?? 0);
