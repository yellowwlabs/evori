import React, { useEffect, useRef, useState } from 'react';
import {
  AppSharedSnapshot,
  BookmarkNode,
  BrowserStateSnapshot,
  SiteKeyword,
  SuggestionItem,
} from '../../shared/types';
import {
  editableAddress,
  getEngineTitle,
  prettyHost,
  resolveUrlFromInput,
} from '../../shared/address';
import { UIIcons } from './Icons';

interface OmniboxProps {
  winState: BrowserStateSnapshot;
  shared: AppSharedSnapshot;
  overPage: boolean;
  initialText?: string;
  onDismiss: () => void;
}

export const Omnibox: React.FC<OmniboxProps> = ({
  winState,
  shared,
  overPage,
  initialText = '',
  onDismiss,
}) => {
  const { prefs } = shared;
  const activeTab = winState.tabs.find((t) => t.id === winState.activeTabId);
  const [typed, setTyped] = useState(initialText);
  const [offers, setOffers] = useState<SuggestionItem[]>([]);
  const [picked, setPicked] = useState<number>(-1);
  const [siteChip, setSiteChip] = useState<SiteKeyword | null>(null);
  const [shaking, setShaking] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTyped(initialText);
    setSiteChip(null);
    setPicked(-1);
    setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 10);
  }, [initialText, winState.activeTabId]);

  useEffect(() => {
    const q = typed.trim();
    if (!q || siteChip) {
      setOffers([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await window.evori.getSuggestions(q, winState.activeTabId || undefined);
        setOffers(res);
        setPicked(res.length > 0 ? 0 : -1);
      } catch {
        setOffers([]);
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [typed, siteChip, winState.activeTabId]);

  const handleChange = (val: string) => {
    setTyped(val);
    if (!siteChip && val.endsWith(' ')) {
      const kw = val.trim().toLowerCase();
      const found = prefs.siteKeywords.find((k) => k.keyword.toLowerCase() === kw);
      if (found) {
        setSiteChip(found);
        setTyped('');
      }
    }
  };

  const submitQuery = async (overrideTarget?: SuggestionItem) => {
    if (!winState.activeTabId) return;

    if (siteChip) {
      const q = typed.trim();
      if (!q) {
        triggerShake();
        return;
      }
      const targetUrl = siteChip.template.replace('%s', encodeURIComponent(q));
      await window.evori.navigateTab(winState.activeTabId, targetUrl);
      onDismiss();
      return;
    }

    if (overrideTarget) {
      if (overrideTarget.kind === 'command' && overrideTarget.commandId) {
        window.evori.executeCommand(overrideTarget.commandId);
        onDismiss();
        return;
      }
      if (overrideTarget.kind === 'open' && overrideTarget.tabId) {
        window.evori.selectTab(overrideTarget.tabId);
        onDismiss();
        return;
      }
      await window.evori.navigateTab(winState.activeTabId, overrideTarget.url);
      onDismiss();
      return;
    }

    const raw = typed.trim();
    if (!raw) {
      triggerShake();
      return;
    }

    if (picked >= 0 && offers[picked]) {
      const sel = offers[picked];
      // If user typed a literal URL, go straight to it unless they navigated list explicitly
      if (resolveUrlFromInput(raw) && picked === 0 && sel.kind !== 'command') {
        await window.evori.navigateTab(winState.activeTabId, raw);
        onDismiss();
        return;
      }
      await submitQuery(sel);
      return;
    }

    await window.evori.navigateTab(winState.activeTabId, raw);
    onDismiss();
  };

  const triggerShake = () => {
    setShaking(true);
    setTimeout(() => setShaking(false), 460);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (siteChip) {
        setSiteChip(null);
      } else if (overPage) {
        onDismiss();
      } else {
        setTyped('');
      }
      return;
    }
    if (e.key === 'Backspace' && !typed && siteChip) {
      setSiteChip(null);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (offers.length > 0) setPicked((p) => (p + 1) % offers.length);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (offers.length > 0) setPicked((p) => (p <= 0 ? offers.length - 1 : p - 1));
      return;
    }
    if (e.key === 'Tab' && picked >= 0 && offers[picked] && offers[picked].url) {
      e.preventDefault();
      setTyped(editableAddress(offers[picked].url));
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      void submitQuery();
    }
  };

  // Home bookmarks & recent places for blank New Tab
  const flatBookmarks: BookmarkNode[] = [];
  const collectBookmarks = (nodes: BookmarkNode[]) => {
    for (const n of nodes) {
      if (n.url) flatBookmarks.push(n);
      if (n.children) collectBookmarks(n.children);
    }
  };
  collectBookmarks(shared.bookmarks[winState.profileId] || []);
  const homeBookmarks = flatBookmarks.slice(0, 8);
  const recentPlaces = shared.history
    .filter((h) => h.profileId === winState.profileId)
    .slice(0, 5);

  const hasDropdown = offers.length > 0;
  const engineTitle = getEngineTitle(prefs.searchEngine, prefs.customSearchUrl);

  return (
    <div
      onClick={(e) => {
        if (overPage && e.target === e.currentTarget) onDismiss();
      }}
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: 60,
        background: overPage
          ? prefs.fieldHidesPage
            ? 'var(--ground)'
            : 'color-mix(in srgb, var(--ground) 76%, transparent)'
          : 'transparent',
        backdropFilter: overPage ? 'blur(6px)' : undefined,
        zIndex: 40,
      }}
    >
      <div
        style={{
          width: 'min(560px, calc(100% - 32px))',
          position: 'relative',
        }}
      >
        {/* Main 560px Pill Field */}
        <div
          className={shaking ? 'shake-anim' : undefined}
          style={{
            height: 50,
            padding: '0 22px',
            borderRadius: 14,
            background: 'var(--ground)',
            border: `1px solid ${shaking ? 'rgba(220,38,38,0.45)' : 'var(--hairline)'}`,
            boxShadow: 'var(--shadow-soft)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          {siteChip && (
            <span
              style={{
                padding: '3px 9px',
                borderRadius: 999,
                background: 'var(--wash)',
                color: 'var(--ink)',
                fontSize: 12,
                fontWeight: 500,
                flexShrink: 0,
              }}
            >
              Search {siteChip.name}
            </span>
          )}
          {activeTab?.shy && !siteChip && (
            <span
              style={{
                padding: '2px 8px',
                borderRadius: 999,
                background: 'var(--wash)',
                color: 'var(--muted)',
                fontSize: 11,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                flexShrink: 0,
              }}
            >
              <UIIcons.EyeOff size={11} />
              Private
            </span>
          )}
          <input
            ref={inputRef}
            value={typed}
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              siteChip
                ? `Search ${siteChip.name}…`
                : `Enter address or search ${engineTitle}`
            }
            aria-label="Address or search"
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              background: 'transparent',
              color: 'var(--ink)',
              fontSize: 15,
              lineHeight: '22px',
            }}
          />
          {typed && (
            <button
              className="evori-door"
              style={{ width: 22, height: 22 }}
              onClick={() => {
                setTyped('');
                inputRef.current?.focus();
              }}
              title="Clear"
            >
              <UIIcons.Close size={12} />
            </button>
          )}
        </div>

        {/* Floating Suggestions Dropdown */}
        {hasDropdown && (
          <div
            style={{
              position: 'absolute',
              top: 58,
              left: 0,
              right: 0,
              background: 'var(--ground)',
              border: '1px solid var(--hairline)',
              borderRadius: 14,
              boxShadow: 'var(--shadow-menu)',
              padding: 6,
              maxHeight: 340,
              overflowY: 'auto',
              zIndex: 50,
            }}
          >
            {offers.map((offer, idx) => {
              const isSelected = idx === picked;
              return (
                <div
                  key={offer.id}
                  onMouseEnter={() => setPicked(idx)}
                  onClick={() => void submitQuery(offer)}
                  style={{
                    height: 40,
                    padding: '0 10px',
                    borderRadius: 9,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    cursor: 'pointer',
                    background: isSelected ? 'var(--wash)' : 'transparent',
                  }}
                >
                  <span style={{ color: 'var(--muted)', display: 'inline-flex', flexShrink: 0 }}>
                    {offer.favicon ? (
                      <img src={offer.favicon} alt="" width={15} height={15} style={{ borderRadius: 3 }} />
                    ) : offer.kind === 'command' ? (
                      <UIIcons.Sparkles size={14} />
                    ) : offer.kind === 'suggested' ? (
                      <UIIcons.Search size={14} />
                    ) : offer.kind === 'bookmark' ? (
                      <UIIcons.BookOpen size={14} />
                    ) : (
                      <UIIcons.Globe size={14} />
                    )}
                  </span>
                  <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <span
                      style={{
                        fontSize: 13,
                        fontWeight: 500,
                        color: 'var(--ink)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {offer.kind === 'command' || offer.kind === 'suggested'
                        ? offer.key
                        : offer.title}
                    </span>
                    {offer.url && offer.kind !== 'suggested' && (
                      <span
                        style={{
                          fontSize: 11.5,
                          color: 'var(--muted)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {prettyHost(offer.url)}
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--muted)', flexShrink: 0 }}>
                    {offer.kind === 'open'
                      ? 'Switch to Tab'
                      : offer.kind === 'command'
                      ? offer.shortcut || 'Command'
                      : offer.kind === 'bookmark'
                      ? 'Bookmark'
                      : offer.kind === 'suggested'
                      ? engineTitle
                      : ''}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* New Tab Home Bookmarks & Recent Places (when blank & nothing typed) */}
        {!overPage && !typed && !siteChip && (
          <div style={{ marginTop: 22, display: 'flex', flexDirection: 'column', gap: 18 }}>
            {prefs.homeGridOnNewTab && homeBookmarks.length > 0 && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                  gap: 8,
                }}
              >
                {homeBookmarks.map((b) => (
                  <button
                    key={b.id}
                    onClick={() =>
                      b.url && winState.activeTabId && void window.evori.navigateTab(winState.activeTabId, b.url)
                    }
                    className="evori-press"
                    style={{
                      height: 44,
                      padding: '0 12px',
                      borderRadius: 10,
                      border: '1px solid var(--hairline)',
                      background: 'color-mix(in srgb, var(--ground) 88%, transparent)',
                      color: 'var(--ink)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <UIIcons.Globe size={13} />
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 500,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {b.title}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {prefs.recentOnNewTab && recentPlaces.length > 0 && (
              <div style={{ padding: '0 6px' }}>
                <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 6 }}>
                  Recent
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {recentPlaces.map((h) => (
                    <button
                      key={h.id}
                      onClick={() =>
                        winState.activeTabId && void window.evori.navigateTab(winState.activeTabId, h.url)
                      }
                      style={{
                        height: 30,
                        padding: '0 10px',
                        borderRadius: 8,
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--ink)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--hover)')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                        {h.favicon ? (
                          <img src={h.favicon} alt="" width={14} height={14} style={{ borderRadius: 3 }} />
                        ) : (
                          <UIIcons.Globe size={13} />
                        )}
                        <span
                          style={{
                            fontSize: 12.5,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {h.title}
                        </span>
                      </span>
                      <span style={{ fontSize: 11, color: 'var(--muted)', flexShrink: 0 }}>
                        {prettyHost(h.url)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
