import { describe, expect, it } from 'vitest';
import {
  buildSearchUrl,
  cleanTrackingUrl,
  editableAddress,
  getEngineTemplate,
  isSendableForSuggestions,
  matchExactAddressCommand,
  matchNearAddressCommands,
  normalizeCustomTemplate,
  normalizeReachableUrl,
  parseInternalUrl,
  prettyHost,
  resolveUrlFromInput,
} from '../src/shared/address';

describe('Address & URL detection', () => {
  it('resolves public domains to https and local hosts to http', () => {
    expect(resolveUrlFromInput('example.com')).toBe('https://example.com/');
    expect(resolveUrlFromInput('docs.github.com/en')).toBe('https://docs.github.com/en');
    expect(resolveUrlFromInput('localhost:3000')).toBe('http://localhost:3000/');
    expect(resolveUrlFromInput('127.0.0.1:8080/api')).toBe('http://127.0.0.1:8080/api');
    expect(resolveUrlFromInput('192.168.1.5')).toBe('http://192.168.1.5/');
    expect(resolveUrlFromInput('printer.local')).toBe('http://printer.local/');
  });

  it('rejects plain search phrases and emails as URLs', () => {
    expect(resolveUrlFromInput('hello world')).toBeNull();
    expect(resolveUrlFromInput('todo')).toBeNull();
    expect(resolveUrlFromInput('user@example.com')).toBeNull();
    expect(resolveUrlFromInput('1.2.3')).toBeNull();
  });

  it('handles Windows file paths and internal evori:// URLs', () => {
    expect(resolveUrlFromInput('C:\\Users\\test\\index.html')).toBe(
      'file:///C:/Users/test/index.html'
    );
    expect(resolveUrlFromInput('data:text/html,<h1>Evori Test</h1>')).toBe(
      'data:text/html,<h1>Evori Test</h1>'
    );
    expect(resolveUrlFromInput('evori://settings/privacy')).toBe('evori://settings/privacy');
    expect(resolveUrlFromInput('search://history')).toBe('evori://history');
    expect(parseInternalUrl('evori://settings/tabs')).toEqual({
      kind: 'settings',
      detail: 'tabs',
    });
  });

  it('rewrites 0.0.0.0 to localhost and formats editable/pretty hosts', () => {
    expect(normalizeReachableUrl('http://0.0.0.0:5173/')).toBe('http://localhost:5173/');
    expect(editableAddress('https://example.com/')).toBe('example.com');
    expect(prettyHost('https://www.github.com/driceroland/Search')).toBe(
      'github.com/driceroland/Search'
    );
  });
});

describe('CleanLink tracking parameter stripping', () => {
  it('removes utm_* and known trackers while preserving real params', () => {
    const dirty =
      'https://example.com/post?id=42&utm_source=x&fbclid=123&gclid=abc#section';
    expect(cleanTrackingUrl(dirty)).toBe('https://example.com/post?id=42#section');
  });

  it('removes si only on YouTube and Spotify', () => {
    expect(cleanTrackingUrl('https://www.youtube.com/watch?v=abc&si=xyz')).toBe(
      'https://www.youtube.com/watch?v=abc'
    );
    expect(cleanTrackingUrl('https://example.com/api?si=keepme')).toBe(
      'https://example.com/api?si=keepme'
    );
  });

  it('never alters signed URLs', () => {
    const signed =
      'https://bucket.s3.amazonaws.com/file.zip?X-Amz-Signature=deadbeef&utm_source=test';
    expect(cleanTrackingUrl(signed)).toBe(signed);
  });
});

describe('Search engines, suggestions privacy, and commands', () => {
  it('builds search URLs and custom templates', () => {
    expect(normalizeCustomTemplate('kagi.com/search?q={searchTerms}')).toBe(
      'https://kagi.com/search?q=%s'
    );
    expect(buildSearchUrl('evori browser', getEngineTemplate('duckduckgo'))).toBe(
      'https://duckduckgo.com/?q=evori%20browser'
    );
  });

  it('blocks URLs, Windows paths, and emails from leaving for search suggestions', () => {
    expect(isSendableForSuggestions('weather paris')).toBe(true);
    expect(isSendableForSuggestions('example.com')).toBe(false);
    expect(isSendableForSuggestions('C:\\secret\\notes.txt')).toBe(false);
    expect(isSendableForSuggestions('alice@example.com')).toBe(false);
    expect(isSendableForSuggestions('mailto:test@test.com')).toBe(false);
  });

  it('matches exact and near address bar commands', () => {
    expect(matchExactAddressCommand('Settings')?.id).toBe('app.settings');
    expect(matchExactAddressCommand('settings for gmail')).toBeNull();
    expect(matchNearAddressCommands('downl').some((c) => c.id === 'history.downloads')).toBe(
      true
    );
  });
});
