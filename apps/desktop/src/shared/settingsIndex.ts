// Evori Settings search index and section definitions

export type SettingsPageId =
  | 'whatsNew'
  | 'general'
  | 'appearance'
  | 'themes'
  | 'tabs'
  | 'browsing'
  | 'spaces'
  | 'passwords'
  | 'privacy'
  | 'extensions'
  | 'keyboard'
  | 'about';

export interface SettingsGroupDef {
  id: string;
  page: SettingsPageId;
  title: string;
}

export interface SettingsItemDef {
  id: string;
  group: string;
  title: string;
  detail: string;
  more?: string;
  words?: string[];
  advanced?: boolean;
}

export const SETTINGS_PAGES: { id: SettingsPageId; title: string; block: number }[] = [
  { id: 'whatsNew', title: "What's New", block: 0 },
  { id: 'general', title: 'General', block: 0 },
  { id: 'appearance', title: 'Appearance', block: 0 },
  { id: 'themes', title: 'Themes', block: 0 },
  { id: 'tabs', title: 'Tabs', block: 0 },
  { id: 'browsing', title: 'Browsing', block: 0 },
  { id: 'spaces', title: 'Spaces & Pins', block: 0 },
  { id: 'passwords', title: 'Passwords', block: 1 },
  { id: 'privacy', title: 'Privacy', block: 1 },
  { id: 'extensions', title: 'Extensions', block: 1 },
  { id: 'keyboard', title: 'Keyboard & Mouse', block: 1 },
  { id: 'about', title: 'About', block: 2 },
];

export const SETTINGS_GROUPS: SettingsGroupDef[] = [
  { id: 'browser', page: 'general', title: 'Your browser' },
  { id: 'downloads', page: 'general', title: 'Downloads' },
  { id: 'theme', page: 'appearance', title: 'Light and dark' },
  { id: 'window', page: 'appearance', title: 'Window' },
  { id: 'tablook', page: 'appearance', title: 'Tabs' },
  { id: 'motion', page: 'appearance', title: 'Motion' },
  { id: 'themes', page: 'themes', title: 'Home background' },
  { id: 'newtabs', page: 'tabs', title: 'New tabs' },
  { id: 'closing', page: 'tabs', title: 'Closing and switching' },
  { id: 'memory', page: 'tabs', title: 'Memory' },
  { id: 'tabwindows', page: 'tabs', title: 'Windows' },
  { id: 'search', page: 'browsing', title: 'Searching' },
  { id: 'links', page: 'browsing', title: 'Links' },
  { id: 'reading', page: 'browsing', title: 'Reading mode' },
  { id: 'video', page: 'browsing', title: 'Video' },
  { id: 'pages', page: 'browsing', title: 'Pages' },
  { id: 'spaces', page: 'spaces', title: 'Spaces and profiles' },
  { id: 'pins', page: 'spaces', title: 'Pins' },
  { id: 'opening', page: 'spaces', title: 'Opening and starting' },
  { id: 'passwords', page: 'passwords', title: 'Your passwords' },
  { id: 'forms', page: 'passwords', title: 'Filling in forms' },
  { id: 'privacy', page: 'privacy', title: 'Blocking and tracking' },
  { id: 'browsingHistory', page: 'privacy', title: 'Browsing history' },
  { id: 'permissions', page: 'privacy', title: 'Site permissions' },
  { id: 'extensions', page: 'extensions', title: 'Chrome extensions' },
  { id: 'shortcuts', page: 'keyboard', title: 'Keyboard shortcuts' },
  { id: 'peek', page: 'keyboard', title: 'Peek and splits' },
];

export const SETTINGS_ITEMS: SettingsItemDef[] = [
  { id: 'defaultBrowser', group: 'browser', title: 'Default web browser', detail: 'Open web links from other Windows apps in Evori.', words: ['default', 'links'] },
  { id: 'importData', group: 'browser', title: 'Bring things over', detail: 'Import bookmarks, history and passwords from Chrome, Edge, Brave or Firefox.', words: ['import', 'chrome', 'edge'] },
  { id: 'startFresh', group: 'browser', title: 'Start with a fresh window', detail: 'Open with one clean tab instead of restoring your last session.' },
  { id: 'littleWindows', group: 'browser', title: 'Open external links in small windows', detail: 'Links from other apps open in a quiet floating window first.' },
  { id: 'sitesInPanel', group: 'browser', title: 'Websites in the side panel', detail: 'Keep Claude, ChatGPT, Gemini, Perplexity or any page beside your tabs.' },
  { id: 'openDownloads', group: 'downloads', title: 'Open Downloads', detail: 'Choose whether downloads appear in a tab, floating popover or side panel.' },
  { id: 'downloadsFolder', group: 'downloads', title: 'Save downloaded files to', detail: 'Choose the default Windows folder where downloads are saved.' },
  { id: 'askWhereToSave', group: 'downloads', title: 'Ask where to save each file', detail: 'Show the Windows Save As dialog before starting a download.' },

  { id: 'look', group: 'theme', title: 'Appearance', detail: 'Light, dark, or match Windows.', words: ['theme', 'dark mode', 'light mode'] },
  { id: 'duskEnabled', group: 'theme', title: 'Darken light websites', detail: 'Turn bright pages dark when Evori is in dark mode (Ctrl+Shift+D per site).' },
  { id: 'sidebar', group: 'window', title: 'Show tabs in sidebar', detail: 'Keep tabs down the side instead of across the top (Ctrl+Shift+S).' },
  { id: 'sidePosition', group: 'window', title: 'Sidebar side', detail: 'Place the tab column on the left or right edge.' },
  { id: 'narrowStrip', group: 'window', title: 'Narrow to icons', detail: 'Collapse the sidebar to a slim icon strip when dragged narrow.' },
  { id: 'compactStrip', group: 'window', title: 'Shorter top tab strip', detail: 'Use a compact 36px strip when tabs are across the top.' },
  { id: 'alwaysShowAddress', group: 'window', title: 'Always show the address bar', detail: 'Keep the current page address visible in the sidebar, above the page or top strip.' },
  { id: 'showBookmarksBar', group: 'window', title: 'Show bookmarks bar', detail: 'Display your bookmarks strip or place them inside the sidebar.' },
  { id: 'foldButton', group: 'window', title: 'Show fold sidebar button', detail: 'Keep a quick button next to navigation controls to fold tabs away (Ctrl+S).' },
  { id: 'glyph', group: 'tablook', title: 'Tabs wear', detail: 'Show website favicons or clean single-letter monograms.' },
  { id: 'roomyTabs', group: 'tablook', title: 'Roomier tabs', detail: 'Taller tab rows and larger pinned squares.' },
  { id: 'highContrastText', group: 'tablook', title: 'High contrast tab titles', detail: 'Use full ink contrast on inactive tab titles.' },
  { id: 'reducedMotion', group: 'motion', title: 'Reduce animations', detail: 'Make tab switching, panels and sidebar folding immediate.' },
  { id: 'showTabMemory', group: 'motion', title: 'Show tab memory on hover', detail: 'Display approximate memory usage when hovering over a tab.' },

  { id: 'homeTheme', group: 'themes', title: 'New tab background', detail: 'Paint blank tabs with a solid colour, gradient or custom image.' },

  { id: 'newTabPlace', group: 'newtabs', title: 'Open new tabs', detail: 'Place new tabs next to the current tab, at the top, or at the end.' },
  { id: 'leaveNewTabAfterLast', group: 'newtabs', title: 'Leave a new tab when the last tab closes', detail: 'Keep the window open with a fresh tab instead of closing.' },
  { id: 'tabLifeHours', group: 'closing', title: 'Archive idle tabs', detail: 'Automatically move unpinned tabs untouched for a while to Archived Tabs.' },
  { id: 'undoReopensTab', group: 'closing', title: 'Ctrl+Z reopens a closed tab', detail: 'Let Undo bring back recently closed tabs.' },
  { id: 'sleepAfterMinutes', group: 'memory', title: 'Sleep idle tabs', detail: 'Free renderer memory for tabs untouched for a set time.' },
  { id: 'splitView', group: 'tabwindows', title: 'Split View', detail: 'View two or more pages side by side by dragging a tab or pressing Ctrl+Alt+N.' },
  { id: 'splitControls', group: 'tabwindows', title: 'Controls over a page in Split View', detail: 'Show swap, separate and close buttons when hovering a split pane.' },
  { id: 'tabSwitcherKeys', group: 'tabwindows', title: 'Keys in the tab switcher', detail: 'Use W, R, M while holding Ctrl+Tab to close, reload or mute cards.' },

  { id: 'searchEngine', group: 'search', title: 'Search engine', detail: 'Choose the search engine used when typing words into the address bar.' },
  { id: 'searchSuggestions', group: 'search', title: 'Suggestions from your search engine', detail: 'Fetch live query suggestions after a brief pause (never in private tabs).' },
  { id: 'siteKeywords', group: 'search', title: 'Site search shortcuts', detail: 'Type a short keyword like yt or gh followed by space to search a site directly.' },
  { id: 'peekEnabled', group: 'links', title: 'Peek at links', detail: 'Modified-click a link to preview it in a floating overlay.' },
  { id: 'frontLinksBeside', group: 'links', title: 'Open links beside their page', detail: 'Place tabs opened from a page right next to it.' },
  { id: 'readerFollowsLook', group: 'reading', title: 'Reading mode follows light and dark', detail: 'Match article reading view to Evori appearance.' },
  { id: 'autoFloatVideo', group: 'video', title: 'Float playing video automatically', detail: 'Pop out video when switching away from a playing tab.' },
  { id: 'httpsOnly', group: 'pages', title: 'Prefer HTTPS', detail: 'Upgrade insecure links to HTTPS automatically when available.' },

  { id: 'usesSpaces', group: 'spaces', title: 'Spaces', detail: 'Separate sets of tabs in one window, each with its own colour and cookies.' },
  { id: 'profiles', group: 'spaces', title: 'Profiles', detail: 'Completely isolated browser profiles with separate history, bookmarks and cookies.' },
  { id: 'usesTabGroups', group: 'spaces', title: 'Tab groups', detail: 'Organize tabs into collapsible named sections.' },
  { id: 'pinFolders', group: 'pins', title: 'Folders in pinned rows', detail: 'Group pinned tabs into collapsible folders.' },
  { id: 'pinsPeek', group: 'pins', title: 'Open external links from pins in a peek', detail: 'Keep pinned apps anchored while previewing links.' },
  { id: 'addressCommands', group: 'opening', title: 'Address bar commands', detail: 'Type settings, bookmarks, history or downloads to jump straight there.' },
  { id: 'homeGridOnNewTab', group: 'opening', title: 'Show Home bookmarks on a new tab', detail: 'Display your Home folder bookmarks below the address field.' },
  { id: 'recentOnNewTab', group: 'opening', title: 'Recent places in the new tab', detail: 'Show recently visited pages on blank tabs.' },

  { id: 'offerSavePasswords', group: 'passwords', title: 'Offer to save passwords', detail: 'Store sign-ins encrypted locally with Windows DPAPI.' },
  { id: 'autofillForms', group: 'forms', title: 'Offer saved accounts on sign-in forms', detail: 'Show matching saved accounts when clicking a username or password field.' },

  { id: 'shieldEnabled', group: 'privacy', title: 'Block ads and trackers (Shield)', detail: 'Stop known third-party ad networks and trackers at the network level.' },
  { id: 'customFilters', group: 'privacy', title: 'Custom filter lists', detail: 'Add Adblock/EasyList style filter lists or custom rules.' },
  { id: 'preventCrossSiteTracking', group: 'privacy', title: 'Reduce cross-site tracking', detail: 'Restrict third-party tracking cookies and beacons.' },
  { id: 'cleanCopiedLinks', group: 'privacy', title: 'Clean tracking parameters when copying links', detail: 'Strip utm_*, fbclid, gclid and similar trackers with Copy Clean Link.' },
  { id: 'clearBrowsingHistory', group: 'browsingHistory', title: 'Clear browsing history', detail: 'Remove visited URLs and search history for a chosen time range without touching bookmarks, passwords, or cookies.', words: ['history', 'clear', 'search history', 'visited', 'last hour', '24 hours', '7 days', 'all time', 'delete'] },
  { id: 'siteNotifications', group: 'permissions', title: 'Website notifications', detail: 'Allow websites you approve to show Windows notifications.' },

  { id: 'extensionsList', group: 'extensions', title: 'Installed extensions', detail: 'Load unpacked Chrome extensions or install by Chrome Web Store URL.' },

  { id: 'shortcutsEditor', group: 'shortcuts', title: 'Customize shortcuts', detail: 'Rebind keyboard shortcuts for tabs, navigation, panels and tools.' },
];
