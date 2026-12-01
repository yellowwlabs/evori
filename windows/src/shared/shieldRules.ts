// Shield network filter domains, ad selectors, and cosmetic rules

export const SHIELD_UNWANTED_DOMAINS: string[] = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'googletagservices.com',
  'google-analytics.com',
  'googletagmanager.com',
  'adservice.google.com',
  'amazon-adsystem.com',
  'adnxs.com',
  'adsrvr.org',
  'criteo.com',
  'criteo.net',
  'taboola.com',
  'outbrain.com',
  'rubiconproject.com',
  'pubmatic.com',
  'openx.net',
  'casalemedia.com',
  'smartadserver.com',
  'sharethrough.com',
  'indexww.com',
  'bidswitch.net',
  '33across.com',
  'teads.tv',
  'moatads.com',
  'adroll.com',
  'scorecardresearch.com',
  'quantserve.com',
  'chartbeat.com',
  'hotjar.com',
  'mouseflow.com',
  'fullstory.com',
  'clarity.ms',
  'mixpanel.com',
  'amplitude.com',
  'segment.com',
  'segment.io',
  'branch.io',
  'appsflyer.com',
  'adjust.com',
  'analytics.tiktok.com',
  'connect.facebook.net',
  'ads-twitter.com',
  'analytics.twitter.com',
  'intergient.com',
  'btloader.com',
  'ad-delivery.net',
  'mentorsticks.com',
  'dns-finder.com',
  'confiant-integrations.net',
  'cloudflareinsights.com',
  'smartclip.net',
  'imrworldwide.com',
];

export const SHIELD_COSMETIC_SLOTS: string[] = [
  '.adsbygoogle',
  'ins.adsbygoogle',
  '[id^="google_ads_"]',
  '[id^="div-gpt-ad"]',
  '[id^="taboola-"]',
  '#taboola-below-article',
  'iframe[src*="doubleclick.net"]',
  'iframe[src*="googlesyndication"]',
  'iframe[src*="amazon-adsystem"]',
  '.ad-slot',
  '.ad-slot-container',
  '.top-banner-ad-container',
  '.ad-leaderboard',
  '.ad-billboard',
  '.ad-giga',
  '.ad-mpu',
  '.ad-mrec',
  '.ad-unit',
  '.adunit',
  '.adslot',
  '.dfp-ad',
  '.gpt-ad',
  '.w_ad',
];

export const SHIELD_SITE_SLOTS: { hosts: string[]; selector: string }[] = [
  { hosts: ['as.com', 'elpais.com'], selector: '.ad' },
  { hosts: ['theguardian.com'], selector: '.top-fronts-banner-ad-container' },
  { hosts: ['independent.co.uk', 'the-independent.com'], selector: '#billboard-wrapper' },
  { hosts: ['cnn.com'], selector: '.ad-slot-header__wrapper' },
  { hosts: ['albumoftheyear.org'], selector: '.headerAd, .homePageAdSquare' },
  {
    hosts: ['reddit.com'],
    selector:
      'shreddit-ad-post, shreddit-comments-page-ad, shreddit-sidebar-ad, shreddit-dynamic-ad-link, comment-tree-ad, .promotedlink',
  },
];

export const YOUTUBE_AD_PATH_PATTERNS: RegExp[] = [
  /\/youtubei\/v1\/player\/ad_break/i,
  /\/api\/stats\/ads/i,
  /\/ptracking/i,
  /\/pagead\//i,
  /\/get_midroll_info/i,
];

export interface ParsedFilterRules {
  networkBlocks: { pattern: RegExp; domains?: string[]; thirdPartyOnly: boolean }[];
  networkExceptions: { pattern: RegExp; domains?: string[] }[];
  genericSelectors: string[];
  siteSelectors: { domains: string[]; selector: string }[];
  ruleCount: number;
}

export function hostMatchesDomainList(host: string, domains: string[]): boolean {
  const h = host.toLowerCase().replace(/\.+$/, '');
  for (const d of domains) {
    const clean = d.toLowerCase().replace(/^\*\.?/, '').replace(/\.+$/, '');
    if (!clean) continue;
    if (h === clean || (clean.includes('.') && h.endsWith('.' + clean))) {
      return true;
    }
  }
  return false;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function compileAdblockUrlPattern(rawPattern: string): RegExp | null {
  let pat = rawPattern.trim();
  if (!pat) return null;
  let prefix = '';
  let suffix = '';
  if (pat.startsWith('||')) {
    prefix = '^https?://([^/]+\\.)?';
    pat = pat.slice(2);
  } else if (pat.startsWith('|')) {
    prefix = '^';
    pat = pat.slice(1);
  }
  if (pat.endsWith('|')) {
    suffix = '$';
    pat = pat.slice(0, -1);
  }
  const body = pat
    .split('*')
    .map((part) => part.split('^').map(escapeRegex).join('([^a-zA-Z0-9_.-]|$)'))
    .join('.*');
  try {
    return new RegExp(prefix + body + suffix, 'i');
  } catch {
    return null;
  }
}

export function parseCustomFilterList(text: string): ParsedFilterRules {
  const result: ParsedFilterRules = {
    networkBlocks: [],
    networkExceptions: [],
    genericSelectors: [],
    siteSelectors: [],
    ruleCount: 0,
  };

  const lines = text.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('!') || /^\[adblock/i.test(line)) continue;

    // Cosmetic hiding rule: domains##selector
    const cosmeticIdx = line.indexOf('##');
    if (cosmeticIdx !== -1 && !line.startsWith('@@')) {
      const domainsPart = line.slice(0, cosmeticIdx).trim();
      const selector = line.slice(cosmeticIdx + 2).trim();
      if (!selector || selector.includes(':has(') && selector.length > 500) continue;
      if (!domainsPart) {
        result.genericSelectors.push(selector);
      } else {
        const domains = domainsPart
          .split(',')
          .map((d) => d.trim())
          .filter((d) => d && !d.startsWith('~'));
        if (domains.length > 0) {
          result.siteSelectors.push({ domains, selector });
        }
      }
      result.ruleCount++;
      continue;
    }

    if (line.includes('#@#') || line.includes('#?#')) continue;

    const isException = line.startsWith('@@');
    const ruleBody = isException ? line.slice(2) : line;
    const dollarIdx = ruleBody.indexOf('$');
    const urlPart = dollarIdx === -1 ? ruleBody : ruleBody.slice(0, dollarIdx);
    const optionsPart = dollarIdx === -1 ? '' : ruleBody.slice(dollarIdx + 1);

    const pattern = compileAdblockUrlPattern(urlPart);
    if (!pattern) continue;

    let thirdPartyOnly = false;
    let domains: string[] | undefined;
    if (optionsPart) {
      const opts = optionsPart.split(',').map((o) => o.trim().toLowerCase());
      if (opts.includes('third-party')) thirdPartyOnly = true;
      for (const opt of opts) {
        if (opt.startsWith('domain=')) {
          domains = opt
            .slice('domain='.length)
            .split('|')
            .filter((d) => d && !d.startsWith('~'));
        }
      }
    }

    if (isException) {
      result.networkExceptions.push({ pattern, domains });
    } else {
      result.networkBlocks.push({ pattern, domains, thirdPartyOnly });
    }
    result.ruleCount++;
  }

  return result;
}

export function buildCosmeticCssForHost(
  host: string,
  customRules: ParsedFilterRules[]
): string {
  const selectors = [...SHIELD_COSMETIC_SLOTS];
  for (const entry of SHIELD_SITE_SLOTS) {
    if (hostMatchesDomainList(host, entry.hosts)) {
      selectors.push(entry.selector);
    }
  }
  for (const list of customRules) {
    selectors.push(...list.genericSelectors);
    for (const siteRule of list.siteSelectors) {
      if (hostMatchesDomainList(host, siteRule.domains)) {
        selectors.push(siteRule.selector);
      }
    }
  }
  if (selectors.length === 0) return '';
  return `${selectors.join(', ')} { display: none !important; }`;
}
