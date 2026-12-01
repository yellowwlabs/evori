import { InternalPage, InternalPageKind, SearchEngineId, SiteKeyword } from './types';

export const INTERNAL_SCHEME = 'evori';

export const INTERNAL_PAGES: Record<
  InternalPageKind,
  { title: string; icon: string }
> = {
  settings: { title: 'Settings', icon: 'settings' },
  history: { title: 'History', icon: 'clock' },
  downloads: { title: 'Downloads', icon: 'arrow-down-circle' },
  bookmarks: { title: 'Bookmarks', icon: 'book' },
  passwords: { title: 'Passwords', icon: 'key' },
  archive: { title: 'Archived Tabs', icon: 'archive' },
  import: { title: 'Bring Things Over', icon: 'download' },
  'release-notes': { title: "What's New", icon: 'sparkles' },
};

export function parseInternalUrl(raw: string): InternalPage | null {
  try {
    const trimmed = raw.trim();
    const match = /^(evori|search):\/\/([a-z0-9-]+)(?:\/(.*))?$/i.exec(trimmed);
    if (!match) return null;
    const host = match[2].toLowerCase() as InternalPageKind;
    if (!(host in INTERNAL_PAGES)) return null;
    const detail = match[3] ? decodeURIComponent(match[3].replace(/\/+$/, '')) : undefined;
    return { kind: host, detail: detail || undefined };
  } catch {
    return null;
  }
}

export function formatInternalUrl(page: InternalPage): string {
  const base = `${INTERNAL_SCHEME}://${page.kind}`;
  return page.detail ? `${base}/${encodeURIComponent(page.detail)}` : base;
}

const OUR_SCHEMES = new Set(['http', 'https', 'file', 'about', 'data', 'evori', 'search']);

export function isLanHost(host: string): boolean {
  const lower = host.toLowerCase();
  return ['local', 'lan', 'home', 'home.arpa', 'localdomain', 'internal'].some(
    (suffix) => lower === suffix || lower.endsWith('.' + suffix)
  );
}

export function isPrivateIp(host: string): boolean {
  const parts = host.split('.');
  if (parts.length !== 4) return false;
  const octets = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : -1));
  if (octets.some((n) => n < 0 || n > 255)) return false;
  return (
    octets[0] === 10 ||
    (octets[0] === 192 && octets[1] === 168) ||
    (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31)
  );
}

function looksLikeHost(host: string): boolean {
  if (host === 'localhost') return true;
  const ipv4Parts = host.split('.');
  if (
    ipv4Parts.length === 4 &&
    ipv4Parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) >= 0 && Number(p) <= 255)
  ) {
    return true;
  }
  const labels = host.split('.');
  if (labels.length < 2) return false;
  for (const label of labels) {
    if (!label || label.startsWith('-') || label.endsWith('-')) return false;
    if (!/^[\p{L}\p{N}-]+$/u.test(label)) return false;
  }
  const tld = labels[labels.length - 1];
  return tld.length >= 2 && /^[\p{L}]+$/u.test(tld);
}

export function resolveUrlFromInput(typed: string): string | null {
  const text = typed.trim();
  if (!text) return null;

  if (/^(about|data):/i.test(text)) {
    return text;
  }

  // Windows local file path like C:\foo\bar.html (paths can contain spaces)
  if (/^[a-zA-Z]:[\\/]/.test(text)) {
    return 'file:///' + text.replace(/\\/g, '/');
  }

  if (/^file:\/\//i.test(text)) {
    try {
      return new URL(text).toString();
    } catch {
      return null;
    }
  }

  if (/\s/.test(text)) return null;

  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):\/\//.exec(text);
  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    if (!OUR_SCHEMES.has(scheme)) return null;
    if (scheme === 'search') {
      const internal = parseInternalUrl(text);
      if (internal) return formatInternalUrl(internal);
    }
    try {
      return new URL(text).toString();
    } catch {
      return null;
    }
  }

  const head = text.split(/[/?#]/)[0];
  if (head.includes('@')) return null; // email address
  if (head.startsWith('[::1]')) {
    return `http://${text}`;
  }

  const host = head.split(':')[0].toLowerCase();
  if (!looksLikeHost(host)) return null;

  const isLocal =
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    isLanHost(host) ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    isPrivateIp(host);

  const candidate = `${isLocal ? 'http' : 'https'}://${text}`;
  try {
    return new URL(candidate).toString();
  } catch {
    return null;
  }
}

export function normalizeReachableUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    if (u.hostname === '0.0.0.0' && (u.protocol === 'http:' || u.protocol === 'https:')) {
      u.hostname = 'localhost';
      return u.toString();
    }
    return rawUrl;
  } catch {
    return rawUrl;
  }
}

export function prettyHost(rawUrl: string): string {
  const internal = parseInternalUrl(rawUrl);
  if (internal) return INTERNAL_PAGES[internal.kind].title;
  try {
    const u = new URL(rawUrl);
    if (u.protocol === 'file:') {
      const parts = u.pathname.split('/').filter(Boolean);
      return parts[parts.length - 1] || 'Local File';
    }
    if (!u.hostname) return rawUrl;
    const bare = u.hostname.startsWith('www.') ? u.hostname.slice(4) : u.hostname;
    return u.pathname === '/' || !u.pathname ? bare : bare + u.pathname;
  } catch {
    return rawUrl;
  }
}

export function bareHost(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    const h = u.hostname.toLowerCase();
    return h.startsWith('www.') ? h.slice(4) : h;
  } catch {
    return '';
  }
}

export function editableAddress(rawUrl: string): string {
  const internal = parseInternalUrl(rawUrl);
  if (internal) return formatInternalUrl(internal);
  try {
    const u = new URL(rawUrl);
    const full = u.toString();
    const scheme = u.protocol.replace(/:$/, '');
    const prefix = `${scheme}://`;
    if (!full.toLowerCase().startsWith(prefix)) return full;
    const short = full.slice(prefix.length);
    const candidates =
      u.pathname === '/' && !u.search && !u.hash && short.endsWith('/')
        ? [short.slice(0, -1), short]
        : [short];
    for (const c of candidates) {
      const back = resolveUrlFromInput(c);
      if (back && (back === full || back + '/' === full)) return c;
    }
    return full;
  } catch {
    return rawUrl;
  }
}

// CleanLink tracking parameter removal
const TRACKING_PARAMS = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'gbraid',
  'wbraid',
  'msclkid',
  'yclid',
  'twclid',
  'ttclid',
  'mc_eid',
  'igshid',
  'igsh',
  '_hsenc',
  '_hsmi',
  'mkt_tok',
]);

const SITE_TRACKING_PARAMS: Record<string, string[]> = {
  si: ['youtube.com', 'youtu.be', 'spotify.com'],
};

const SIGNATURE_PARAMS = new Set(['x-amz-signature', 'x-goog-signature', 'signature', 'sig']);

export function cleanTrackingUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return rawUrl;
    if (!u.search) return rawUrl;
    const host = u.hostname.toLowerCase();
    const params = Array.from(u.searchParams.entries());
    if (params.some(([k]) => SIGNATURE_PARAMS.has(k.toLowerCase()))) return rawUrl;
    let changed = false;
    const kept: [string, string][] = [];
    for (const [k, v] of params) {
      const lower = k.toLowerCase();
      const siteList = SITE_TRACKING_PARAMS[lower];
      const isSiteTracker =
        siteList?.some((s) => host === s || host.endsWith('.' + s)) ?? false;
      if (lower.startsWith('utm_') || TRACKING_PARAMS.has(lower) || isSiteTracker) {
        changed = true;
      } else {
        kept.push([k, v]);
      }
    }
    if (!changed) return rawUrl;
    u.search = '';
    for (const [k, v] of kept) {
      u.searchParams.append(k, v);
    }
    return u.toString();
  } catch {
    return rawUrl;
  }
}

// Built-in search engines and suggestion endpoints
export const SEARCH_ENGINES: {
  id: SearchEngineId;
  title: string;
  template: string;
  suggestEndpoint: string | null;
}[] = [
  {
    id: 'google',
    title: 'Google',
    template: 'https://www.google.com/search?q=%s',
    suggestEndpoint: 'https://suggestqueries.google.com/complete/search?client=firefox&q=%s',
  },
  {
    id: 'duckduckgo',
    title: 'DuckDuckGo',
    template: 'https://duckduckgo.com/?q=%s',
    suggestEndpoint: 'https://duckduckgo.com/ac/?q=%s&type=list',
  },
  {
    id: 'bing',
    title: 'Bing',
    template: 'https://www.bing.com/search?q=%s',
    suggestEndpoint: 'https://www.bing.com/osjson.aspx?query=%s',
  },
  {
    id: 'ecosia',
    title: 'Ecosia',
    template: 'https://www.ecosia.org/search?q=%s',
    suggestEndpoint: 'https://ac.ecosia.org/autocomplete?q=%s&type=list',
  },
  {
    id: 'startpage',
    title: 'Startpage',
    template: 'https://www.startpage.com/sp/search?query=%s',
    suggestEndpoint: 'https://www.startpage.com/osuggestions?q=%s',
  },
  {
    id: 'kagi',
    title: 'Kagi',
    template: 'https://kagi.com/search?q=%s',
    suggestEndpoint: 'https://kagi.com/api/autosuggest?q=%s',
  },
  {
    id: 'brave',
    title: 'Brave Search',
    template: 'https://search.brave.com/search?q=%s',
    suggestEndpoint: 'https://search.brave.com/api/suggest?q=%s',
  },
  {
    id: 'qwant',
    title: 'Qwant',
    template: 'https://www.qwant.com/?q=%s',
    suggestEndpoint: 'https://api.qwant.com/api/suggest/?q=%s&client=opensearch',
  },
  {
    id: 'custom',
    title: 'Custom',
    template: 'https://www.google.com/search?q=%s',
    suggestEndpoint: null,
  },
];

export function normalizeCustomTemplate(template: string): string {
  let text = template.trim().replace(/\{searchTerms\}/g, '%s');
  if (text && !text.includes('://')) text = 'https://' + text;
  return text;
}

export function getEngineTemplate(engine: SearchEngineId, customUrl = ''): string {
  if (engine === 'custom') {
    const normalized = normalizeCustomTemplate(customUrl);
    if (normalized.includes('%s')) {
      try {
        const u = new URL(normalized.replace('%s', 'test'));
        if (u.protocol === 'http:' || u.protocol === 'https:') return normalized;
      } catch {
        // fallback
      }
    }
    return SEARCH_ENGINES[0].template;
  }
  return SEARCH_ENGINES.find((e) => e.id === engine)?.template ?? SEARCH_ENGINES[0].template;
}

export function getEngineTitle(engine: SearchEngineId, customUrl = ''): string {
  if (engine !== 'custom') {
    return SEARCH_ENGINES.find((e) => e.id === engine)?.title ?? 'Google';
  }
  const normalized = normalizeCustomTemplate(customUrl);
  try {
    const u = new URL(normalized.replace('%s', 'test'));
    return u.hostname.replace(/^www\./, '');
  } catch {
    return 'Google';
  }
}

export function buildSearchUrl(query: string, template: string): string {
  const words = query.trim();
  const encoded = encodeURIComponent(words);
  return template.replace('%s', encoded);
}

export function isSendableForSuggestions(typed: string): boolean {
  const text = typed.trim();
  if (!text || text.length > 80 || /[\r\n]/.test(text)) return false;
  if (resolveUrlFromInput(text) !== null) return false;
  const tokens = text.split(/\s+/);
  const first = tokens[0] ?? text;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(first)) return false;
  if (
    first.startsWith('/') ||
    first.startsWith('~') ||
    first.startsWith('./') ||
    first.startsWith('../') ||
    text.includes('\\') ||
    /^[a-zA-Z]:/.test(first)
  ) {
    return false;
  }
  if (tokens.length === 1 && (first.includes('.') || first.includes('/'))) return false;
  if (tokens.some((t) => t.includes('@'))) return false;
  return true;
}

export const KNOWN_SITES: { key: string; title: string; url: string }[] = [
  { key: 'github.com', title: 'GitHub', url: 'https://github.com/' },
  { key: 'youtube.com', title: 'YouTube', url: 'https://www.youtube.com/' },
  { key: 'wikipedia.org', title: 'Wikipedia', url: 'https://www.wikipedia.org/' },
  { key: 'reddit.com', title: 'Reddit', url: 'https://www.reddit.com/' },
  { key: 'news.ycombinator.com', title: 'Hacker News', url: 'https://news.ycombinator.com/' },
  { key: 'mail.google.com', title: 'Gmail', url: 'https://mail.google.com/' },
  { key: 'calendar.google.com', title: 'Google Calendar', url: 'https://calendar.google.com/' },
  { key: 'drive.google.com', title: 'Google Drive', url: 'https://drive.google.com/' },
  { key: 'claude.ai', title: 'Claude', url: 'https://claude.ai/' },
  { key: 'chatgpt.com', title: 'ChatGPT', url: 'https://chatgpt.com/' },
  { key: 'linear.app', title: 'Linear', url: 'https://linear.app/' },
  { key: 'figma.com', title: 'Figma', url: 'https://www.figma.com/' },
  { key: 'notion.so', title: 'Notion', url: 'https://www.notion.so/' },
  { key: 'x.com', title: 'X', url: 'https://x.com/' },
  { key: 'linkedin.com', title: 'LinkedIn', url: 'https://www.linkedin.com/' },
];

export const DEFAULT_SITE_KEYWORDS: SiteKeyword[] = [
  { id: 'kw-yt', keyword: 'yt', name: 'YouTube', template: 'https://www.youtube.com/results?search_query=%s' },
  { id: 'kw-gh', keyword: 'gh', name: 'GitHub', template: 'https://github.com/search?q=%s' },
  { id: 'kw-wp', keyword: 'w', name: 'Wikipedia', template: 'https://en.wikipedia.org/wiki/Special:Search?search=%s' },
  { id: 'kw-rd', keyword: 'r', name: 'Reddit', template: 'https://www.reddit.com/search/?q=%s' },
];

export interface AddressCommandDef {
  id: string;
  aliases: string[];
  title: string;
  shortcut?: string;
}

export const ADDRESS_COMMANDS: AddressCommandDef[] = [
  { id: 'app.settings', aliases: ['settings', 'preferences'], title: 'Settings', shortcut: 'Ctrl+,' },
  { id: 'file.newTab', aliases: ['new tab'], title: 'New Tab', shortcut: 'Ctrl+T' },
  { id: 'file.newPrivateTab', aliases: ['new private tab', 'private tab'], title: 'New Private Tab', shortcut: 'Ctrl+Shift+N' },
  { id: 'spaces.new', aliases: ['new space'], title: 'New Space' },
  { id: 'bookmarks.show', aliases: ['bookmarks'], title: 'Bookmarks', shortcut: 'Ctrl+Shift+O' },
  { id: 'history.show', aliases: ['history'], title: 'History', shortcut: 'Ctrl+H' },
  { id: 'history.downloads', aliases: ['downloads'], title: 'Downloads', shortcut: 'Ctrl+Shift+J' },
  { id: 'app.passwords', aliases: ['passwords'], title: 'Passwords', shortcut: 'Ctrl+Alt+L' },
  { id: 'view.sidebar', aliases: ['toggle sidebar', 'sidebar'], title: 'Show Tabs in Sidebar', shortcut: 'Ctrl+Shift+S' },
  { id: 'view.fold', aliases: ['fold sidebar', 'hide sidebar'], title: 'Fold Sidebar', shortcut: 'Ctrl+S' },
  { id: 'view.reader', aliases: ['reading mode', 'reader'], title: 'Reading Mode', shortcut: 'Ctrl+Shift+R' },
  { id: 'view.hideElement', aliases: ['hide element', 'hide something'], title: 'Hide Element on Page', shortcut: 'Ctrl+Shift+H' },
  { id: 'view.split', aliases: ['split view', 'split current page'], title: 'Split Current Page', shortcut: 'Ctrl+Alt+N' },
  { id: 'file.import', aliases: ['import', 'bring things over'], title: 'Bring Things Over…' },
  { id: 'app.archive', aliases: ['archive', 'archived tabs'], title: 'Archived Tabs' },
];

export function matchExactAddressCommand(typed: string): AddressCommandDef | null {
  const needle = typed.trim().toLowerCase();
  if (!needle) return null;
  return ADDRESS_COMMANDS.find((cmd) => cmd.aliases.includes(needle)) ?? null;
}

export function matchNearAddressCommands(typed: string): AddressCommandDef[] {
  const needle = typed.trim().toLowerCase();
  if (needle.length < 3) return [];
  return ADDRESS_COMMANDS.filter(
    (cmd) =>
      !cmd.aliases.includes(needle) &&
      (cmd.title.toLowerCase().includes(needle) ||
        cmd.aliases.some((a) => a.includes(needle)))
  ).slice(0, 3);
}
