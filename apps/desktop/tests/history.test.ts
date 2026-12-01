import { describe, expect, it } from 'vitest';
import {
  countMatchingHistory,
  DAY_MS,
  getHistoryCutoff,
  HOUR_MS,
  isSearchEngineUrl,
  pruneHistoryDatabases,
  WEEK_MS,
} from '../src/shared/history';
import { HistoryEntry, SearchHistoryEntry } from '../src/shared/types';

const NOW = 1_750_000_000_000;

function sampleHistory(): HistoryEntry[] {
  return [
    {
      id: 'h-recent-site',
      url: 'https://example.com/article',
      title: 'Example Article',
      visitCount: 2,
      lastVisited: NOW - 10 * 60_000, // 10 minutes ago
      profileId: 'p1',
    },
    {
      id: 'h-recent-search',
      url: 'https://www.google.com/search?q=evori+browser',
      title: 'evori browser - Google Search',
      visitCount: 1,
      lastVisited: NOW - 20 * 60_000, // 20 minutes ago
      profileId: 'p1',
    },
    {
      id: 'h-day-site',
      url: 'https://news.ycombinator.com/',
      title: 'Hacker News',
      visitCount: 5,
      lastVisited: NOW - 12 * HOUR_MS, // 12 hours ago
      profileId: 'p1',
    },
    {
      id: 'h-week-site',
      url: 'https://developer.mozilla.org/',
      title: 'MDN',
      visitCount: 3,
      lastVisited: NOW - 4 * DAY_MS, // 4 days ago
      profileId: 'p1',
    },
    {
      id: 'h-old-site',
      url: 'https://archive.org/',
      title: 'Internet Archive',
      visitCount: 1,
      lastVisited: NOW - 14 * DAY_MS, // 14 days ago
      profileId: 'p1',
    },
  ];
}

function sampleSearches(): SearchHistoryEntry[] {
  return [
    {
      id: 's-10m',
      query: 'evori browser',
      url: 'https://www.google.com/search?q=evori+browser',
      engine: 'google',
      timestamp: NOW - 20 * 60_000,
      profileId: 'p1',
    },
    {
      id: 's-12h',
      query: 'electron webcontentsview',
      url: 'https://duckduckgo.com/?q=electron+webcontentsview',
      engine: 'duckduckgo',
      timestamp: NOW - 12 * HOUR_MS,
      profileId: 'p1',
    },
    {
      id: 's-4d',
      query: 'vitest timer mocks',
      url: 'https://www.bing.com/search?q=vitest+timer+mocks',
      engine: 'bing',
      timestamp: NOW - 4 * DAY_MS,
      profileId: 'p1',
    },
    {
      id: 's-14d',
      query: 'retrocomputing',
      url: 'https://search.brave.com/search?q=retrocomputing',
      engine: 'brave',
      timestamp: NOW - 14 * DAY_MS,
      profileId: 'p1',
    },
  ];
}

describe('Browsing history time cutoffs and permanent pruning', () => {
  it('computes accurate cutoffs for hour, 24hours, 7days, and all time', () => {
    expect(getHistoryCutoff('hour', NOW)).toBe(NOW - HOUR_MS);
    expect(getHistoryCutoff('24hours', NOW)).toBe(NOW - DAY_MS);
    expect(getHistoryCutoff('7days', NOW)).toBe(NOW - WEEK_MS);
    expect(getHistoryCutoff('all', NOW)).toBe(0);
  });

  it('identifies search engine query URLs accurately', () => {
    expect(isSearchEngineUrl('https://www.google.com/search?q=hello')).toBe(true);
    expect(isSearchEngineUrl('https://duckduckgo.com/?q=privacy')).toBe(true);
    expect(isSearchEngineUrl('https://www.bing.com/search?q=windows')).toBe(true);
    expect(isSearchEngineUrl('https://github.com/trending')).toBe(false);
  });

  it('clears only the last hour when range is hour', () => {
    const res = pruneHistoryDatabases(
      sampleHistory(),
      sampleSearches(),
      { range: 'hour', includeVisitedUrls: true, includeSearchHistory: true },
      NOW
    );
    expect(res.removedUrls).toBe(2);
    expect(res.removedSearches).toBe(1);
    expect(res.remainingHistory.map((h) => h.id)).toEqual(['h-day-site', 'h-week-site', 'h-old-site']);
    expect(res.remainingSearchHistory.map((s) => s.id)).toEqual(['s-12h', 's-4d', 's-14d']);
  });

  it('clears the last 24 hours across visited URLs and search history', () => {
    const res = pruneHistoryDatabases(
      sampleHistory(),
      sampleSearches(),
      { range: '24hours', includeVisitedUrls: true, includeSearchHistory: true },
      NOW
    );
    expect(res.removedUrls).toBe(3);
    expect(res.removedSearches).toBe(2);
    expect(res.remainingHistory.map((h) => h.id)).toEqual(['h-week-site', 'h-old-site']);
    expect(res.remainingSearchHistory.map((s) => s.id)).toEqual(['s-4d', 's-14d']);
  });

  it('clears the last 7 days while preserving older entries', () => {
    const res = pruneHistoryDatabases(
      sampleHistory(),
      sampleSearches(),
      { range: '7days', includeVisitedUrls: true, includeSearchHistory: true },
      NOW
    );
    expect(res.removedUrls).toBe(4);
    expect(res.removedSearches).toBe(3);
    expect(res.remainingHistory.map((h) => h.id)).toEqual(['h-old-site']);
    expect(res.remainingSearchHistory.map((s) => s.id)).toEqual(['s-14d']);
  });

  it('clears all browsing and search history for all time', () => {
    const res = pruneHistoryDatabases(
      sampleHistory(),
      sampleSearches(),
      { range: 'all', includeVisitedUrls: true, includeSearchHistory: true },
      NOW
    );
    expect(res.removedUrls).toBe(5);
    expect(res.removedSearches).toBe(4);
    expect(res.remainingHistory).toEqual([]);
    expect(res.remainingSearchHistory).toEqual([]);
  });

  it('supports selective clearing of visited URLs without deleting search history', () => {
    const counts = countMatchingHistory(
      sampleHistory(),
      sampleSearches(),
      { range: 'hour', includeVisitedUrls: true, includeSearchHistory: false },
      NOW
    );
    expect(counts).toEqual({ matchingUrls: 1, matchingSearches: 0 });

    const res = pruneHistoryDatabases(
      sampleHistory(),
      sampleSearches(),
      { range: 'hour', includeVisitedUrls: true, includeSearchHistory: false },
      NOW
    );
    expect(res.removedUrls).toBe(1);
    expect(res.removedSearches).toBe(0);
    expect(res.remainingHistory.some((h) => h.id === 'h-recent-search')).toBe(true);
    expect(res.remainingHistory.some((h) => h.id === 'h-recent-site')).toBe(false);
    expect(res.remainingSearchHistory).toHaveLength(4);
  });
});
