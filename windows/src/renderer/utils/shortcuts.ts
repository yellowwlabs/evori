export interface ShortcutItem {
  id: string;
  section: string;
  title: string;
  defaultCombo: string;
}

export const SHORTCUT_DEFINITIONS: ShortcutItem[] = [
  { id: 'file.openAddress', section: 'Navigation', title: 'Focus Address Bar', defaultCombo: 'Ctrl+L' },
  { id: 'tabs.switcher', section: 'Tabs', title: 'Quick Tab Search', defaultCombo: 'Ctrl+K' },
  { id: 'file.newTab', section: 'Tabs', title: 'New Tab', defaultCombo: 'Ctrl+T' },
  { id: 'file.newPrivateTab', section: 'Tabs', title: 'New Private Tab', defaultCombo: 'Ctrl+Shift+N' },
  { id: 'file.closeTab', section: 'Tabs', title: 'Close Tab', defaultCombo: 'Ctrl+W' },
  { id: 'file.reopen', section: 'Tabs', title: 'Reopen Closed Tab', defaultCombo: 'Ctrl+Shift+T' },
  { id: 'tabs.duplicate', section: 'Tabs', title: 'Duplicate Tab', defaultCombo: 'Ctrl+D' },
  { id: 'file.newWindow', section: 'Window', title: 'New Window', defaultCombo: 'Ctrl+N' },
  { id: 'nav.back', section: 'Navigation', title: 'Back', defaultCombo: 'Alt+Left / Ctrl+[' },
  { id: 'nav.forward', section: 'Navigation', title: 'Forward', defaultCombo: 'Alt+Right / Ctrl+]' },
  { id: 'view.reload', section: 'Navigation', title: 'Reload Page', defaultCombo: 'Ctrl+R / F5' },
  { id: 'view.reloadOrigin', section: 'Navigation', title: 'Reload From Origin', defaultCombo: 'Ctrl+Alt+R' },
  { id: 'view.sidebar', section: 'View', title: 'Tabs in Sidebar / Top', defaultCombo: 'Ctrl+Shift+S' },
  { id: 'view.fold', section: 'View', title: 'Fold Sidebar', defaultCombo: 'Ctrl+S' },
  { id: 'view.reader', section: 'Tools', title: 'Reading Mode', defaultCombo: 'Ctrl+Shift+R' },
  { id: 'view.float', section: 'Tools', title: 'Float Video (PiP)', defaultCombo: 'Ctrl+Shift+P' },
  { id: 'view.hideElement', section: 'Tools', title: 'Hide Element on Page', defaultCombo: 'Ctrl+Shift+H' },
  { id: 'view.duskSite', section: 'Tools', title: 'Toggle Dark Page (Dusk)', defaultCombo: 'Ctrl+Shift+D' },
  { id: 'view.split', section: 'Split View', title: 'Split Current Page', defaultCombo: 'Ctrl+Alt+N' },
  { id: 'edit.find', section: 'Edit', title: 'Find on Page', defaultCombo: 'Ctrl+F' },
  { id: 'edit.copyClean', section: 'Edit', title: 'Copy Clean Address', defaultCombo: 'Ctrl+Shift+C' },
  { id: 'edit.pasteAndGo', section: 'Edit', title: 'Paste and Go', defaultCombo: 'Ctrl+Shift+V' },
  { id: 'bookmarks.toggle', section: 'Bookmarks', title: 'Bookmark This Page', defaultCombo: 'Ctrl+Shift+B' },
  { id: 'bookmarks.show', section: 'Bookmarks', title: 'Open Bookmarks', defaultCombo: 'Ctrl+Shift+O' },
  { id: 'history.show', section: 'History', title: 'Open History', defaultCombo: 'Ctrl+H / Ctrl+Y' },
  { id: 'history.downloads', section: 'Downloads', title: 'Open Downloads', defaultCombo: 'Ctrl+Shift+J' },
  { id: 'app.passwords', section: 'Passwords', title: 'Open Passwords', defaultCombo: 'Ctrl+Alt+L' },
  { id: 'app.settings', section: 'App', title: 'Open Settings', defaultCombo: 'Ctrl+,' },
];
