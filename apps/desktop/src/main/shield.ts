import { Session } from 'electron';
import {
  buildCosmeticCssForHost,
  hostMatchesDomainList,
  parseCustomFilterList,
  ParsedFilterRules,
  SHIELD_UNWANTED_DOMAINS,
  YOUTUBE_AD_PATH_PATTERNS,
} from '../shared/shieldRules';
import { CustomFilterList, VeilRule } from '../shared/types';
import { store } from './store';

class ShieldEngine {
  private enabled = true;
  private pausedHosts = new Set<string>();
  private customLists: CustomFilterList[] = [];
  private parsedCustom: ParsedFilterRules[] = [];
  private attachedSessions = new WeakSet<Session>();
  private blockedCounts = new Map<number, number>(); // webContentsId -> blocked count

  init(enabled: boolean) {
    this.enabled = enabled;
    this.pausedHosts = new Set(store.loadShieldPaused().map((h) => h.toLowerCase()));
    this.customLists = store.loadCustomFilters();
    this.recompileCustom();
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getPausedHosts(): string[] {
    return Array.from(this.pausedHosts).sort();
  }

  isPaused(host: string | null | undefined): boolean {
    if (!host) return false;
    const h = host.toLowerCase().replace(/^www\./, '');
    return Array.from(this.pausedHosts).some((p) => h === p || h.endsWith('.' + p));
  }

  setPaused(host: string, paused: boolean) {
    const clean = host.toLowerCase().replace(/^www\./, '');
    if (!clean) return;
    if (paused) this.pausedHosts.add(clean);
    else this.pausedHosts.delete(clean);
    store.saveShieldPaused(Array.from(this.pausedHosts));
  }

  getCustomLists(): CustomFilterList[] {
    return this.customLists;
  }

  addCustomList(name: string, rulesText: string, url?: string): CustomFilterList {
    const parsed = parseCustomFilterList(rulesText);
    const entry: CustomFilterList = {
      id: crypto.randomUUID(),
      name: name.trim() || 'Custom Filter List',
      url,
      rulesText,
      enabled: true,
      ruleCount: parsed.ruleCount,
      updatedAt: Date.now(),
    };
    this.customLists.push(entry);
    store.saveCustomFilters(this.customLists);
    this.recompileCustom();
    return entry;
  }

  toggleCustomList(id: string, enabled: boolean) {
    const item = this.customLists.find((l) => l.id === id);
    if (item) {
      item.enabled = enabled;
      store.saveCustomFilters(this.customLists);
      this.recompileCustom();
    }
  }

  removeCustomList(id: string) {
    this.customLists = this.customLists.filter((l) => l.id !== id);
    store.saveCustomFilters(this.customLists);
    this.recompileCustom();
  }

  private recompileCustom() {
    this.parsedCustom = this.customLists
      .filter((l) => l.enabled)
      .map((l) => parseCustomFilterList(l.rulesText));
  }

  getBlockedCount(webContentsId: number): number {
    return this.blockedCounts.get(webContentsId) ?? 0;
  }

  resetBlockedCount(webContentsId: number) {
    this.blockedCounts.set(webContentsId, 0);
  }

  attachSession(sess: Session) {
    if (this.attachedSessions.has(sess)) return;
    this.attachedSessions.add(sess);

    sess.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (details, callback) => {
      if (!this.enabled) {
        callback({ cancel: false });
        return;
      }

      // Never block top-level mainFrame navigation
      if (details.resourceType === 'mainFrame') {
        callback({ cancel: false });
        return;
      }

      let reqUrl: URL;
      try {
        reqUrl = new URL(details.url);
      } catch {
        callback({ cancel: false });
        return;
      }

      let pageHost = '';
      if (details.referrer) {
        try {
          pageHost = new URL(details.referrer).hostname.toLowerCase();
        } catch {
          // ignore
        }
      }
      if (!pageHost && details.webContents) {
        try {
          pageHost = new URL(details.webContents.getURL()).hostname.toLowerCase();
        } catch {
          // ignore
        }
      }

      if (pageHost && this.isPaused(pageHost)) {
        callback({ cancel: false });
        return;
      }

      const reqHost = reqUrl.hostname.toLowerCase();
      const isThirdParty = pageHost
        ? reqHost !== pageHost && !reqHost.endsWith('.' + pageHost.replace(/^www\./, ''))
        : true;

      // Check custom exceptions first
      for (const list of this.parsedCustom) {
        for (const exc of list.networkExceptions) {
          if (exc.pattern.test(details.url)) {
            if (!exc.domains || (pageHost && hostMatchesDomainList(pageHost, exc.domains))) {
              callback({ cancel: false });
              return;
            }
          }
        }
      }

      // Built-in third-party ad/tracker domains
      let blocked = false;
      if (isThirdParty && hostMatchesDomainList(reqHost, SHIELD_UNWANTED_DOMAINS)) {
        blocked = true;
      }

      // YouTube ad paths
      if (!blocked && (reqHost.endsWith('youtube.com') || reqHost.endsWith('googlevideo.com'))) {
        if (YOUTUBE_AD_PATH_PATTERNS.some((p) => p.test(reqUrl.pathname))) {
          blocked = true;
        }
      }

      // Custom network block rules
      if (!blocked) {
        for (const list of this.parsedCustom) {
          for (const rule of list.networkBlocks) {
            if (rule.thirdPartyOnly && !isThirdParty) continue;
            if (rule.domains && (!pageHost || !hostMatchesDomainList(pageHost, rule.domains))) continue;
            if (rule.pattern.test(details.url)) {
              blocked = true;
              break;
            }
          }
          if (blocked) break;
        }
      }

      if (blocked && details.webContentsId) {
        this.blockedCounts.set(
          details.webContentsId,
          (this.blockedCounts.get(details.webContentsId) ?? 0) + 1
        );
      }

      callback({ cancel: blocked });
    });
  }

  buildCosmeticCss(host: string): string {
    if (!this.enabled || !host || this.isPaused(host)) return '';
    return buildCosmeticCssForHost(host, this.parsedCustom);
  }

  buildCurtainCss(veils: VeilRule[]): string {
    if (!veils || veils.length === 0) return '';
    const selectors = veils.map((v) => v.selector).filter(Boolean);
    if (selectors.length === 0) return '';
    return `${selectors.join(', ')} { display: none !important; }`;
  }
}

export const shieldEngine = new ShieldEngine();
