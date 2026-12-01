import { app, BrowserWindow, Menu } from 'electron';
import { browserManager } from './browserManager';
import { registerIpcHandlers } from './ipcHandlers';

// Ensure AppUserModelId & product name for Windows 10/11 taskbar & notifications
app.setName('Surf');
if (process.platform === 'win32') {
  app.setAppUserModelId('com.surfbrowser.app');
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    const urlArg = argv.find((arg) => /^(https?|surf|search):\/\//i.test(arg));
    if (urlArg) {
      browserManager.openExternalUrlInBestWindow(urlArg);
    } else {
      const winId = browserManager.getActiveWindowId();
      if (winId) {
        const win = BrowserWindow.fromId(winId);
        if (win) {
          if (win.isMinimized()) win.restore();
          win.focus();
        }
      } else {
        browserManager.createWindow();
      }
    }
  });

  app.whenReady().then(() => {
    // Remove default Windows application menu bar; Surf uses Search's clean frameless UI
    Menu.setApplicationMenu(null);
    registerIpcHandlers();
    browserManager.init();

    const startupUrl = process.argv.find((arg) => /^(https?|surf|search):\/\//i.test(arg));
    if (startupUrl) {
      browserManager.openExternalUrlInBestWindow(startupUrl);
    }
  });

  app.on('before-quit', () => {
    browserManager.shutdown();
  });

  app.on('window-all-closed', () => {
    app.quit();
  });
}
