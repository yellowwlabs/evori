export type Look = 'light' | 'dark' | 'system';
export type GlyphMode = 'icons' | 'letters';
export type SidebarPosition = 'left' | 'right';
export type AddressPlace = 'side' | 'page';
export type AddressWidth = 'small' | 'medium';
export type DownloadsOpening = 'tab' | 'popover' | 'panel';
export type NewTabPlace = 'next' | 'top' | 'end';
export type TabLifeHours = 0 | 12 | 24 | 168 | 720;
export type PeekClick = 'shift' | 'altShift' | 'ctrlAlt';
export type SearchEngineId =
  | 'google'
  | 'duckduckgo'
  | 'bing'
  | 'ecosia'
  | 'startpage'
  | 'kagi'
  | 'brave'
  | 'qwant'
  | 'custom';

export type InternalPageKind =
  | 'settings'
  | 'history'
  | 'downloads'
  | 'bookmarks'
  | 'passwords'
  | 'archive'
  | 'import'
  | 'release-notes';

export interface InternalPage {
  kind: InternalPageKind;
  detail?: string;
}

export type HomeThemeFamily = 'off' | 'solid' | 'gradient' | 'image';

export interface HomeTuning {
  intensity: number;
  density: number;
  scale: number;
  solid: string;
  gradientA: string;
  gradientB: string;
  angle: number;
  imagePath?: string;
}

export interface SiteKeyword {
  id: string;
  keyword: string;
  name: string;
  template: string;
}

export interface Preferences {
  // General
  welcomed: boolean;
  startFresh: boolean;
  littleWindowsForExternalLinks: boolean;
  openDownloads: DownloadsOpening;
  downloadsFolder: string;
  askWhereToSave: boolean;
  searchSuggestions: boolean;
  peekEnabled: boolean;
  peekClick: PeekClick;
  peekStaysWithTab: boolean;
  sitesInPanel: boolean;

  // Appearance
  look: Look;
  sidebar: boolean;
  sidePosition: SidebarPosition;
  columnWidth: number;
  narrowStrip: boolean;
  compactStrip: boolean;
  roomyTabs: boolean;
  bigPinSquares: boolean;
  highContrastText: boolean;
  glyph: GlyphMode;
  alwaysShowAddress: boolean;
  addressPlace: AddressPlace;
  addressWidth: AddressWidth;
  showNavigationButtons: boolean;
  navigationLeft: boolean;
  foldButton: boolean;
  doorsUp: boolean;
  showBookmarksBar: boolean;
  bookmarksInSidebar: boolean;
  reducedMotion: boolean;
  slideColumn: boolean;
  showTabMemory: boolean;
  showStatusLink: boolean;
  duskEnabled: boolean;
  fieldHidesPage?: boolean;

  // Themes
  homeTheme: HomeThemeFamily;
  homeTuning: HomeTuning;

  // Tabs
  newTabPlace: NewTabPlace;
  tabLifeHours: TabLifeHours;
  sleepAfterMinutes: number;
  splitView: boolean;
  splitControls: boolean;
  tabSwitcherKeys: boolean;
  leaveNewTabAfterLast: boolean;
  undoReopensTab: boolean;
  frontLinksBeside: boolean;
  swipeBackCloses: boolean;

  // Browsing
  searchEngine: SearchEngineId;
  customSearchUrl: string;
  customSuggestUrl: string;
  siteKeywords: SiteKeyword[];
  readerFollowsLook: boolean;
  autoFloatVideo: boolean;
  videoKeys: boolean;
  popupWindows: boolean;
  httpsOnly: boolean;

  // Spaces & Pins
  usesSpaces: boolean;
  showSpaceButtons: boolean;
  spacesOnCtrlNumbers: boolean;
  usesTabGroups: boolean;
  pinFolders: boolean;
  pinsPeek: boolean;
  pinsPreview: boolean;
  addressCommands: boolean;
  homeGridOnNewTab: boolean;
  recentOnNewTab: boolean;
  pinCounts: boolean;

  // Passwords & Autofill
  offerSavePasswords: boolean;
  autofillForms: boolean;

  // Privacy
  shieldEnabled: boolean;
  preventCrossSiteTracking: boolean;
  siteNotifications: boolean;
  cleanCopiedLinks: boolean;

  // Shortcuts
  customShortcuts: Record<string, string>;

  // Side Panel
  sidePanelWidth: number;
}

export interface TabRecord {
  id: string;
  title: string;
  customTitle?: string;
  url: string;
  isBlank: boolean;
  internalPage?: InternalPage;
  favicon?: string;
  pinned?: boolean;
  pinFolderId?: string;
  groupId?: string;
  shy: boolean; // private tab
  spaceId: string;
  loading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  audible: boolean;
  muted: boolean;
  playing: boolean;
  asleep: boolean;
  keepAwake: boolean;
  zoom: number;
  readerActive: boolean;
  floatingVideo: boolean;
  lastActiveAt: number;
  unread: boolean;
  memoryKB?: number;
  coverDataUrl?: string;
  securityState?: 'secure' | 'insecure' | 'internal' | 'unknown';
  badgeCount?: number;
}

export interface TabGroup {
  id: string;
  name: string;
  color: string;
  collapsed: boolean;
  spaceId: string;
}

export interface PinFolder {
  id: string;
  name: string;
  collapsed: boolean;
  spaceId: string;
}

export interface TabSplit {
  id: string;
  tabs: string[]; // 2+ tab IDs in order
  ratios: number[]; // sums to 1
  focusedId: string;
  spaceId: string;
}

export interface SpaceGradient {
  colors: string[];
  angle: number;
}

export type SpaceStrength = 'subtle' | 'rich' | 'vivid';

export interface Space {
  id: string;
  name: string;
  colorIndex: number; // 0..5
  icon: string;
  sharesSignIns: boolean;
  downloadsFolder?: string;
  profileId: string;
  gradient?: SpaceGradient;
  strength?: SpaceStrength;
}

export interface Profile {
  id: string;
  name: string;
  homeSpaceId: string;
}

export interface BookmarkNode {
  id: string;
  title: string;
  url?: string; // undefined = folder
  children?: BookmarkNode[];
  createdAt?: number;
}

export interface HistoryEntry {
  id: string;
  url: string;
  title: string;
  visitCount: number;
  lastVisited: number;
  favicon?: string;
  profileId: string;
}

export type HistoryClearRange = 'hour' | '24hours' | '7days' | 'today' | 'all';

export interface SearchHistoryEntry {
  id: string;
  query: string;
  url: string;
  engine: string;
  timestamp: number;
  profileId: string;
}

export interface ClearHistoryOptions {
  range: HistoryClearRange;
  includeVisitedUrls?: boolean;
  includeSearchHistory?: boolean;
  profileId?: string;
}

export interface ClearHistoryResult {
  removedUrls: number;
  removedSearches: number;
}

export interface DownloadItem {
  id: string;
  filename: string;
  url?: string;
  savePath: string;
  totalBytes: number;
  receivedBytes: number;
  state: 'progressing' | 'completed' | 'cancelled' | 'interrupted' | 'paused';
  startedAt: number;
  finishedAt?: number;
}

export interface ArchivedTab {
  id: string;
  title: string;
  url: string;
  favicon?: string;
  spaceId: string;
  archivedAt: number;
}

export interface VeilRule {
  selector: string;
  label: string;
  note?: string;
  date: number;
}

export interface CredentialEntry {
  id: string;
  host: string;
  username: string;
  password?: string; // only sent when explicitly revealed/filled
  lastUsed?: number;
  httpOnly?: boolean;
}

export interface InstalledExtension {
  id: string;
  name: string;
  version: string;
  enabled: boolean;
  path: string;
  pinned?: boolean;
  description?: string;
  iconUrl?: string;
  popupPath?: string;
  fromStore?: boolean;
}

export interface CustomFilterList {
  id: string;
  name: string;
  url?: string;
  rulesText: string;
  enabled: boolean;
  ruleCount: number;
  updatedAt: number;
}

export interface SuggestionItem {
  id: string;
  kind: 'open' | 'visited' | 'bookmark' | 'known' | 'search' | 'suggested' | 'command';
  key: string;
  title: string;
  url: string;
  tabId?: string;
  pinned?: boolean;
  commandId?: string;
  shortcut?: string;
  favicon?: string;
}

export interface FindResult {
  activeMatchOrdinal: number;
  matches: number;
  finalUpdate: boolean;
}

export interface SidePanelState {
  shown: boolean;
  kind: 'site' | 'downloads' | 'extension';
  url?: string;
  title?: string;
  extensionId?: string;
}

export interface PermissionEntry {
  origin: string;
  permission: string;
  allowed: boolean;
}

export interface BrowserStateSnapshot {
  windowId: number;
  profileId: string;
  spaceId: string;
  activeTabId: string | null;
  tabs: TabRecord[];
  tabGroups: TabGroup[];
  pinFolders: PinFolder[];
  splits: TabSplit[];
  folded: boolean;
  sidePanel: SidePanelState;
  peekTab: TabRecord | null;
  isMaximized: boolean;
  isFullScreen: boolean;
  isFocused: boolean;
  canReopenCount: number;
  findState: {
    open: boolean;
    needle: string;
    matchCase: boolean;
    wholeWords: boolean;
    result: FindResult | null;
  };
  hoveredLink: string;
  effectiveDark: boolean;
  isPopup?: boolean;
  isLittle?: boolean;
}

export interface AppSharedSnapshot {
  prefs: Preferences;
  profiles: Profile[];
  spaces: Space[];
  bookmarks: Record<string, BookmarkNode[]>; // keyed by profileId
  history: HistoryEntry[];
  searchHistory: SearchHistoryEntry[];
  downloads: DownloadItem[];
  archive: ArchivedTab[];
  shieldPausedHosts: string[];
  duskSiteOverrides: Record<string, boolean>;
  duskPaused: boolean;
  veilsByHost: Record<string, VeilRule[]>;
  customFilters: CustomFilterList[];
  extensions: InstalledExtension[];
  credentials: CredentialEntry[];
  permissions: PermissionEntry[];
  version: string;
  userDataPath: string;
  isDefaultBrowser: boolean;
}
