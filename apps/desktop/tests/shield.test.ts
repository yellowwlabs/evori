import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  buildCosmeticCssForHost,
  hostMatchesDomainList,
  parseCustomFilterList,
  SHIELD_UNWANTED_DOMAINS,
} from '../src/shared/shieldRules';
import { SETTINGS_ITEMS } from '../src/shared/settingsIndex';
import { Metrics, Palette } from '../src/shared/design';

describe('Shield Adblock & Filter Rules', () => {
  it('matches subdomains cleanly for unwanted tracker list', () => {
    expect(hostMatchesDomainList('pagead2.googlesyndication.com', SHIELD_UNWANTED_DOMAINS)).toBe(
      true
    );
    expect(hostMatchesDomainList('github.com', SHIELD_UNWANTED_DOMAINS)).toBe(false);
  });

  it('parses custom Adblock network, exception, and cosmetic rules', () => {
    const list = `
      ! Comment line
      ||tracker.example.com^$third-party
      @@||allowed.tracker.example.com^
      ##.global-ad-banner
      news.example.com##.paywall-modal
    `;
    const parsed = parseCustomFilterList(list);
    expect(parsed.networkBlocks).toHaveLength(1);
    expect(parsed.networkBlocks[0].thirdPartyOnly).toBe(true);
    expect(parsed.networkBlocks[0].pattern.test('https://sub.tracker.example.com/pixel.js')).toBe(
      true
    );
    expect(parsed.networkExceptions).toHaveLength(1);
    expect(parsed.genericSelectors).toContain('.global-ad-banner');
    expect(parsed.siteSelectors).toHaveLength(1);

    const css = buildCosmeticCssForHost('news.example.com', [parsed]);
    expect(css).toContain('.global-ad-banner');
    expect(css).toContain('.paywall-modal');
    expect(css).toContain('.adsbygoogle');
  });
});

describe('Design tokens & Settings index', () => {
  it('preserves Search palette and layout metrics', () => {
    expect(Metrics.sideDefault).toBe(232);
    expect(Metrics.cardGap).toBe(8);
    expect(Metrics.cardRadius).toBe(10);
    expect(Metrics.fieldWidth).toBe(560);
    expect(Palette.light.ground).toBe('#ffffff');
    expect(SETTINGS_ITEMS.length).toBeGreaterThan(30);
    const rootDir = path.resolve(__dirname, '..');
    expect(fs.existsSync(path.join(rootDir, 'build', 'icon.ico'))).toBe(true);
    expect(fs.existsSync(path.join(rootDir, 'build', 'icon.png'))).toBe(true);
    expect(fs.existsSync(path.join(rootDir, 'src', 'renderer', 'assets', 'evori-logo.png'))).toBe(true);
  });
});
