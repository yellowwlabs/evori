import {
  ClearHistoryOptions,
  ClearHistoryResult,
  HistoryClearRange,
  HistoryEntry,
  SearchHistoryEntry,
} from './types';

export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;
export const WEEK_MS = 7 * DAY_MS;

const SEARCH_ENGINE_PATTERNS: Array<{ hostPattern: RegExp; pathPattern: RegExp; queryParam: string }> = [
  { hostPattern: /(^|\.)google\.[a-z.]+$/i, pathPattern: /^\/search$/i, queryParam: 'q' },
  { hostPattern: /(^|\.)duckduckgo\.com$/i, pathPattern: /^\/$/i, queryParam: 'q' },
  { hostPattern: /(^|\.)bing\.com$/i, pathPattern: /^\/search$/i, queryParam: 'q' },
  { hostPattern: /^search\.brave\.com$/i, pathPattern: /^\/search$/i, queryParam: 'q' },
  { hostPattern: /(^|\.)kagi\.com$/i, pathPattern: /^\/search$/i, queryParam: 'q' },
  { hostPattern: /(^|\.)ecosia\.org$/i, pathPattern: /^\/search$/i, queryParam: 'q' },
  { hostPattern: /(^|\.)startpage\.com$/i, pathPattern: /^\/(sp\/)?search$/i, queryParam: 'q' },
  { hostPattern: /(^|\.)perplexity\.ai$/i, pathPattern: /^\/search$/i, queryParam: 'q' },
];

/** Compute the inclusive timestamp threshold for clearing history records. */
export function getHistoryCutoff(range: HistoryClearRange, now: number = Date.now()): number {
  switch (range) {
    case 'hour':
      return now - HOUR_MS;
    case '24hours':
      return now - DAY_MS;
    case '7days':
      return now - WEEK_MS;
    case 'today': {
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      return start.getTime();
    }
    case 'all':
      return 0;
  }
}

/** Detect whether a URL represents a search engine results query page. */
export function isSearchEngineUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    for (const pattern of SEARCH_ENGINE_PATTERNS) {
      if (
        pattern.hostPattern.test(host) &&
        pattern.pathPattern.test(parsed.pathname) &&
        parsed.searchParams.has(pattern.queryParam)
      ) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function normalizeClearHistoryOptions(
  input: HistoryClearRange | ClearHistoryOptions
): Required<Omit<ClearHistoryOptions, 'profileId'>> & { profileId?: string } {
  if (typeof input === 'string') {
    return {
      range: input,
      includeVisitedUrls: true,
      includeSearchHistory: true,
    };
  }
  return {
    range: input.range,
    includeVisitedUrls: input.includeVisitedUrls ?? true,
    includeSearchHistory: input.includeSearchHistory ?? true,
    profileId: input.profileId,
  };
}

function matchesTimeAndProfile(
  timestamp: number,
  entryProfileId: string,
  range: HistoryClearRange,
  cutoff: number,
  profileId?: string
): boolean {
  if (profileId && entryProfileId !== profileId) return false;
  if (range === 'all') return true;
  return timestamp >= cutoff;
}

/** Count visited URLs and search history entries that match the selected deletion criteria. */
export function countMatchingHistory(
  history: HistoryEntry[],
  searchHistory: SearchHistoryEntry[],
  input: HistoryClearRange | ClearHistoryOptions,
  now: number = Date.now()
): { matchingUrls: number; matchingSearches: number } {
  const opts = normalizeClearHistoryOptions(input);
  const cutoff = getHistoryCutoff(opts.range, now);

  let matchingSearches = 0;
  const searchUrlSet = new Set<string>();
  for (const s of searchHistory) {
    searchUrlSet.add(s.url);
    if (
      opts.includeSearchHistory &&
      matchesTimeAndProfile(s.timestamp, s.profileId, opts.range, cutoff, opts.profileId)
    ) {
      matchingSearches++;
    }
  }

  let matchingUrls = 0;
  for (const h of history) {
    if (!matchesTimeAndProfile(h.lastVisited, h.profileId, opts.range, cutoff, opts.profileId)) {
      continue;
    }
    const isSearchUrl = searchUrlSet.has(h.url) || isSearchEngineUrl(h.url);
    if ((isSearchUrl && opts.includeSearchHistory) || (!isSearchUrl && opts.includeVisitedUrls)) {
      matchingUrls++;
    }
  }

  return { matchingUrls, matchingSearches };
}

/**
 * Remove history entries matching the range and category options, leaving
 * non-matching records intact. Pure helper used by both BrowserManager and tests.
 */
export function pruneHistoryDatabases(
  history: HistoryEntry[],
  searchHistory: SearchHistoryEntry[],
  input: HistoryClearRange | ClearHistoryOptions,
  now: number = Date.now()
): ClearHistoryResult & {
  remainingHistory: HistoryEntry[];
  remainingSearchHistory: SearchHistoryEntry[];
} {
  const opts = normalizeClearHistoryOptions(input);
  const cutoff = getHistoryCutoff(opts.range, now);

  if (!opts.includeVisitedUrls && !opts.includeSearchHistory) {
    return {
      remainingHistory: history,
      remainingSearchHistory: searchHistory,
      removedUrls: 0,
      removedSearches: 0,
    };
  }

  const allSearchUrls = new Set(searchHistory.map((s) => s.url));
  const removedSearchUrls = new Set<string>();

  const remainingSearchHistory = opts.includeSearchHistory
    ? searchHistory.filter((entry) => {
        const shouldRemove = matchesTimeAndProfile(
          entry.timestamp,
          entry.profileId,
          opts.range,
          cutoff,
          opts.profileId
        );
        if (shouldRemove) removedSearchUrls.add(entry.url);
        return !shouldRemove;
      })
    : searchHistory;

  const remainingHistory = history.filter((entry) => {
    const inRangeAndProfile = matchesTimeAndProfile(
      entry.lastVisited,
      entry.profileId,
      opts.range,
      cutoff,
      opts.profileId
    );
    if (!inRangeAndProfile) return true;

    const isSearchUrl =
      removedSearchUrls.has(entry.url) ||
      allSearchUrls.has(entry.url) ||
      isSearchEngineUrl(entry.url);

    if (isSearchUrl) {
      return !opts.includeSearchHistory;
    }
    return !opts.includeVisitedUrls;
  });

  return {
    remainingHistory,
    remainingSearchHistory,
    removedUrls: history.length - remainingHistory.length,
    removedSearches: searchHistory.length - remainingSearchHistory.length,
  };
}
