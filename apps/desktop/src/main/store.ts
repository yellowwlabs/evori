import { app } from 'electron';
import fs from 'fs';
import path from 'path';
import {
  ArchivedTab,
  BookmarkNode,
  CustomFilterList,
  DownloadItem,
  HistoryEntry,
  InstalledExtension,
  PermissionEntry,
  PinFolder,
  Preferences,
  Profile,
  SearchHistoryEntry,
  Space,
  TabGroup,
  TabRecord,
  TabSplit,
  VeilRule,
} from '../shared/types';
import { DEFAULT_SITE_KEYWORDS } from '../shared/address';

export const PERSONAL_PROFILE_ID = '00000000-0000-0000-0000-0000000000a1';
export const FIRST_SPACE_ID = '00000000-0000-0000-0000-000000000001';

export interface SavedWindowSession {
  id: string;
  bounds?: { x: number; y: number; width: number; height: number; maximized?: boolean };
  profileId: string;
  spaceId: string;
  folded: boolean;
  tabs: TabRecord[];
  activeTabId: string | null;
  tabGroups: TabGroup[];
  pinFolders: PinFolder[];
  splits: TabSplit[];
}

export function defaultPreferences(): Preferences {
  let downloadsFolder = '';
  try {
    downloadsFolder = app.getPath('downloads');
  } catch {
    downloadsFolder = path.join(process.env.USERPROFILE || 'C:\\Users\\Default', 'Downloads');
  }
  return {
    welcomed: false,
    startFresh: false,
    littleWindowsForExternalLinks: false,
    openDownloads: 'popover',
    downloadsFolder,
    askWhereToSave: false,
    searchSuggestions: false,
    peekEnabled: true,
    peekClick: 'shift',
    peekStaysWithTab: true,
    sitesInPanel: true,

    look: 'system',
    sidebar: true,
    sidePosition: 'left',
    columnWidth: 232,
    narrowStrip: true,
    compactStrip: false,
    roomyTabs: false,
    bigPinSquares: true,
    highContrastText: false,
    glyph: 'icons',
    alwaysShowAddress: false,
    addressPlace: 'side',
    addressWidth: 'small',
    showNavigationButtons: true,
    navigationLeft: true,
    foldButton: true,
    doorsUp: true,
    showBookmarksBar: false,
    bookmarksInSidebar: false,
    reducedMotion: false,
    slideColumn: false,
    showTabMemory: false,
    showStatusLink: true,
    duskEnabled: false,

    homeTheme: 'off',
    homeTuning: {
      intensity: 1.0,
      density: 0.5,
      scale: 0.5,
      solid: '#E8DFD0',
      gradientA: '#E9B8A0',
      gradientB: '#8E86B8',
      angle: 150,
    },

    newTabPlace: 'end',
    tabLifeHours: 0,
    sleepAfterMinutes: 30,
    splitView: true,
    splitControls: true,
    tabSwitcherKeys: true,
    leaveNewTabAfterLast: true,
    undoReopensTab: true,
    frontLinksBeside: true,
    swipeBackCloses: true,

    searchEngine: 'google',
    customSearchUrl: '',
    customSuggestUrl: '',
    siteKeywords: DEFAULT_SITE_KEYWORDS,
    readerFollowsLook: true,
    autoFloatVideo: false,
    videoKeys: true,
    popupWindows: true,
    httpsOnly: false,

    usesSpaces: false,
    showSpaceButtons: false,
    spacesOnCtrlNumbers: false,
    usesTabGroups: true,
    pinFolders: true,
    pinsPeek: true,
    pinsPreview: true,
    addressCommands: true,
    homeGridOnNewTab: true,
    recentOnNewTab: true,
    pinCounts: true,

    offerSavePasswords: true,
    autofillForms: true,

    shieldEnabled: true,
    preventCrossSiteTracking: true,
    siteNotifications: true,
    cleanCopiedLinks: true,

    customShortcuts: {},
    sidePanelWidth: 380,
  };
}

class EvoriStore {
  private baseDir: string | null = null;

  get world(): string | null {
    const env = process.env.EVORI_PROBE;
    if (!env) return null;
    const clean = env.toLowerCase().replace(/[^a-z0-9-]/g, '');
    return !clean || clean === '1' || clean === 'test' ? 'test' : clean;
  }

  get folder(): string {
    if (this.baseDir) return this.baseDir;
    const userData = app.getPath('userData');
    const dir = this.world ? path.join(userData, 'test-worlds', this.world) : userData;
    fs.mkdirSync(dir, { recursive: true });
    this.baseDir = dir;
    return dir;
  }

  setFolderForTests(dir: string) {
    this.baseDir = dir;
    fs.mkdirSync(dir, { recursive: true });
  }

  filePath(name: string): string {
    return path.join(this.folder, name);
  }

  readJson<T>(name: string, fallback: T): T {
    const file = this.filePath(name);
    const backup = file + '.bak';
    for (const candidate of [file, backup]) {
      try {
        if (!fs.existsSync(candidate)) continue;
        const raw = fs.readFileSync(candidate, 'utf8');
        return JSON.parse(raw) as T;
      } catch {
        // try backup
      }
    }
    return fallback;
  }

  writeJson(name: string, data: unknown): void {
    const file = this.filePath(name);
    const dir = path.dirname(file);
    fs.mkdirSync(dir, { recursive: true });
    const json = JSON.stringify(data, null, 2);
    const tmp = file + '.tmp';
    const backup = file + '.bak';
    try {
      if (fs.existsSync(file)) {
        try {
          fs.copyFileSync(file, backup);
        } catch {
          // ignore backup failure
        }
      }
      fs.writeFileSync(tmp, json, 'utf8');
      fs.renameSync(tmp, file);
    } catch {
      try {
        fs.writeFileSync(file, json, 'utf8');
      } catch {
        // ignore
      }
    }
  }

  loadPreferences(): Preferences {
    const defaults = defaultPreferences();
    const saved = this.readJson<Partial<Preferences>>('preferences.json', {});
    return {
      ...defaults,
      ...saved,
      homeTuning: {
        ...defaults.homeTuning,
        ...(saved.homeTuning || {}),
      },
      customShortcuts: {
        ...defaults.customShortcuts,
        ...(saved.customShortcuts || {}),
      },
    };
  }

  savePreferences(prefs: Preferences): void {
    this.writeJson('preferences.json', prefs);
  }

  loadProfiles(): Profile[] {
    const list = this.readJson<Profile[]>('profiles.json', []);
    if (list.length === 0) {
      return [{ id: PERSONAL_PROFILE_ID, name: 'Personal', homeSpaceId: FIRST_SPACE_ID }];
    }
    if (!list.some((p) => p.id === PERSONAL_PROFILE_ID)) {
      list.unshift({ id: PERSONAL_PROFILE_ID, name: 'Personal', homeSpaceId: FIRST_SPACE_ID });
    }
    return list;
  }

  saveProfiles(profiles: Profile[]): void {
    this.writeJson('profiles.json', profiles);
  }

  loadSpaces(): Space[] {
    const list = this.readJson<Space[]>('spaces.json', []);
    if (list.length === 0) {
      return [
        {
          id: FIRST_SPACE_ID,
          name: 'Personal',
          colorIndex: 0,
          icon: 'home',
          sharesSignIns: true,
          profileId: PERSONAL_PROFILE_ID,
        },
      ];
    }
    return list;
  }

  saveSpaces(spaces: Space[]): void {
    this.writeJson('spaces.json', spaces);
  }

  loadSession(): SavedWindowSession[] {
    return this.readJson<SavedWindowSession[]>('session.json', []);
  }

  saveSession(windows: SavedWindowSession[]): void {
    this.writeJson('session.json', windows);
  }

  loadBookmarks(profileId: string): BookmarkNode[] {
    const filename =
      profileId === PERSONAL_PROFILE_ID ? 'bookmarks.json' : `bookmarks-${profileId}.json`;
    return this.readJson<BookmarkNode[]>(filename, []);
  }

  saveBookmarks(profileId: string, nodes: BookmarkNode[]): void {
    const filename =
      profileId === PERSONAL_PROFILE_ID ? 'bookmarks.json' : `bookmarks-${profileId}.json`;
    this.writeJson(filename, nodes);
  }

  loadHistory(): HistoryEntry[] {
    return this.readJson<HistoryEntry[]>('history.json', []);
  }

  saveHistory(entries: HistoryEntry[]): void {
    this.writeJson('history.json', entries);
  }

  loadSearchHistory(): SearchHistoryEntry[] {
    return this.readJson<SearchHistoryEntry[]>('search-history.json', []);
  }

  saveSearchHistory(entries: SearchHistoryEntry[]): void {
    this.writeJson('search-history.json', entries);
  }

  loadDownloads(): DownloadItem[] {
    return this.readJson<DownloadItem[]>('downloads.json', []);
  }

  saveDownloads(items: DownloadItem[]): void {
    this.writeJson('downloads.json', items.slice(0, 100));
  }

  loadArchive(): ArchivedTab[] {
    return this.readJson<ArchivedTab[]>('archive.json', []);
  }

  saveArchive(items: ArchivedTab[]): void {
    this.writeJson('archive.json', items.slice(0, 500));
  }

  loadVeils(): Record<string, VeilRule[]> {
    return this.readJson<Record<string, VeilRule[]>>('curtain.json', {});
  }

  saveVeils(veils: Record<string, VeilRule[]>): void {
    this.writeJson('curtain.json', veils);
  }

  loadShieldPaused(): string[] {
    return this.readJson<string[]>('shield-paused.json', []);
  }

  saveShieldPaused(hosts: string[]): void {
    this.writeJson('shield-paused.json', hosts);
  }

  loadCustomFilters(): CustomFilterList[] {
    return this.readJson<CustomFilterList[]>('custom-filters.json', []);
  }

  saveCustomFilters(lists: CustomFilterList[]): void {
    this.writeJson('custom-filters.json', lists);
  }

  loadDuskOverrides(): Record<string, boolean> {
    return this.readJson<Record<string, boolean>>('dusk-sites.json', {});
  }

  saveDuskOverrides(map: Record<string, boolean>): void {
    this.writeJson('dusk-sites.json', map);
  }

  loadExtensions(): InstalledExtension[] {
    return this.readJson<InstalledExtension[]>('extensions.json', []);
  }

  saveExtensions(list: InstalledExtension[]): void {
    this.writeJson('extensions.json', list);
  }

  loadPermissions(): PermissionEntry[] {
    return this.readJson<PermissionEntry[]>('permissions.json', []);
  }

  savePermissions(list: PermissionEntry[]): void {
    this.writeJson('permissions.json', list);
  }
}

export const store = new EvoriStore();
