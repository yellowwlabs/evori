import React, { useEffect, useMemo, useState } from 'react';
import {
  AppSharedSnapshot,
  BrowserStateSnapshot,
  HistoryClearRange,
  SearchEngineId,
} from '../../../shared/types';
import { GRADIENT_PRESETS, SOLID_PRESETS } from '../../../shared/design';
import { SEARCH_ENGINES } from '../../../shared/address';
import { countMatchingHistory } from '../../../shared/history';
import {
  SETTINGS_GROUPS,
  SETTINGS_ITEMS,
  SETTINGS_PAGES,
  SettingsPageId,
} from '../../../shared/settingsIndex';
import { SHORTCUT_DEFINITIONS } from '../../utils/shortcuts';
import { EvoriPlateIcon, UIIcons } from '../Icons';

const SettingRow: React.FC<{
  title: string;
  detail: string;
  control: React.ReactNode;
}> = ({ title, detail, control }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 16,
      padding: '12px 14px',
      borderBottom: '1px solid var(--hairline)',
    }}
  >
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink)' }}>{title}</div>
      <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>{detail}</div>
    </div>
    <div style={{ flexShrink: 0 }}>{control}</div>
  </div>
);

const ToggleControl: React.FC<{ value: boolean; onChange: (v: boolean) => void }> = ({
  value,
  onChange,
}) => (
  <button className={`evori-switch ${value ? 'on' : ''}`} onClick={() => onChange(!value)}>
    <span className="evori-switch-knob" />
  </button>
);

const SelectControl: React.FC<{
  value: string | number;
  options: { value: string | number; label: string }[];
  onChange: (val: string) => void;
}> = ({ value, options, onChange }) => (
  <select
    value={value}
    onChange={(e) => onChange(e.target.value)}
    style={{
      height: 28,
      padding: '0 8px',
      borderRadius: 7,
      border: '1px solid var(--hairline)',
      background: 'var(--ground)',
      color: 'var(--ink)',
      fontSize: 12,
      outline: 'none',
    }}
  >
    {options.map((o) => (
      <option key={o.value} value={o.value}>
        {o.label}
      </option>
    ))}
  </select>
);

export const SettingsPage: React.FC<{
  winState: BrowserStateSnapshot;
  shared: AppSharedSnapshot;
  initialSection?: string;
}> = ({ winState, shared, initialSection }) => {
  const { prefs } = shared;
  const [page, setPage] = useState<SettingsPageId>(() => {
    const found = SETTINGS_PAGES.find(
      (p) => p.id.toLowerCase() === (initialSection || '').toLowerCase()
    );
    return found ? found.id : 'general';
  });
  const [query, setQuery] = useState('');
  const [extUrl, setExtUrl] = useState('');
  const [extError, setExtError] = useState('');
  const [extBusy, setExtBusy] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [newKw, setNewKw] = useState({ keyword: '', name: '', template: '' });
  const [filterInput, setFilterInput] = useState({ name: '', rules: '' });
  const [historyRange, setHistoryRange] = useState<'hour' | '24hours' | '7days' | 'all'>('hour');
  const [clearVisitedUrls, setClearVisitedUrls] = useState(true);
  const [clearSearchHistory, setClearSearchHistory] = useState(true);
  const [pendingClear, setPendingClear] = useState<{
    range: HistoryClearRange;
    includeVisitedUrls: boolean;
    includeSearchHistory: boolean;
    matchingUrls: number;
    matchingSearches: number;
  } | null>(null);
  const [clearBusy, setClearBusy] = useState(false);
  const [clearStatus, setClearStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!pendingClear) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !clearBusy) {
        setPendingClear(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingClear, clearBusy]);

  const selectedCounts = useMemo(
    () =>
      countMatchingHistory(shared.history, shared.searchHistory || [], {
        range: historyRange,
        includeVisitedUrls: clearVisitedUrls,
        includeSearchHistory: clearSearchHistory,
      }),
    [shared.history, shared.searchHistory, historyRange, clearVisitedUrls, clearSearchHistory]
  );

  const openClearDialog = (
    range: 'hour' | '24hours' | '7days' | 'all',
    includeUrls: boolean,
    includeSearches: boolean
  ) => {
    const counts = countMatchingHistory(shared.history, shared.searchHistory || [], {
      range,
      includeVisitedUrls: includeUrls,
      includeSearchHistory: includeSearches,
    });
    setClearStatus(null);
    setPendingClear({
      range,
      includeVisitedUrls: includeUrls,
      includeSearchHistory: includeSearches,
      matchingUrls: counts.matchingUrls,
      matchingSearches: counts.matchingSearches,
    });
  };

  const confirmClearHistory = async () => {
    if (!pendingClear || clearBusy) return;
    setClearBusy(true);
    try {
      const res = await window.evori.clearHistory({
        range: pendingClear.range,
        includeVisitedUrls: pendingClear.includeVisitedUrls,
        includeSearchHistory: pendingClear.includeSearchHistory,
      });
      setClearStatus(
        `Permanently deleted ${res.removedUrls} visited ${res.removedUrls === 1 ? 'URL' : 'URLs'} and ${res.removedSearches} search ${res.removedSearches === 1 ? 'query' : 'queries'}.`
      );
      setPendingClear(null);
    } finally {
      setClearBusy(false);
    }
  };

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return SETTINGS_ITEMS.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q) ||
        item.words?.some((w) => w.toLowerCase().includes(q))
    );
  }, [query]);

  const renderControl = (id: string) => {
    switch (id) {
      case 'defaultBrowser':
        return (
          <button
            className="evori-pill-btn"
            onClick={() => void window.evori.setAsDefaultBrowser()}
          >
            {shared.isDefaultBrowser ? 'Default ✓' : 'Make Default'}
          </button>
        );
      case 'importData':
        return (
          <button
            className="evori-pill-btn"
            onClick={() => window.evori.executeCommand('file.import')}
          >
            Open Importer
          </button>
        );
      case 'startFresh':
        return <ToggleControl value={prefs.startFresh} onChange={(v) => window.evori.updatePrefs({ startFresh: v })} />;
      case 'littleWindows':
        return <ToggleControl value={prefs.littleWindowsForExternalLinks} onChange={(v) => window.evori.updatePrefs({ littleWindowsForExternalLinks: v })} />;
      case 'sitesInPanel':
        return <ToggleControl value={prefs.sitesInPanel} onChange={(v) => window.evori.updatePrefs({ sitesInPanel: v })} />;
      case 'openDownloads':
        return (
          <SelectControl
            value={prefs.openDownloads}
            options={[
              { value: 'tab', label: 'In a tab' },
              { value: 'popover', label: 'Floating by the button' },
              { value: 'panel', label: 'In the side panel' },
            ]}
            onChange={(v) => window.evori.updatePrefs({ openDownloads: v as any })}
          />
        );
      case 'downloadsFolder':
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 11.5, color: 'var(--muted)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {prefs.downloadsFolder}
            </span>
            <button className="evori-pill-btn" onClick={() => void window.evori.chooseDownloadsFolder()}>
              Change…
            </button>
          </div>
        );
      case 'askWhereToSave':
        return <ToggleControl value={prefs.askWhereToSave} onChange={(v) => window.evori.updatePrefs({ askWhereToSave: v })} />;

      case 'look':
        return (
          <SelectControl
            value={prefs.look}
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            onChange={(v) => window.evori.updatePrefs({ look: v as any })}
          />
        );
      case 'duskEnabled':
        return <ToggleControl value={prefs.duskEnabled} onChange={(v) => window.evori.updatePrefs({ duskEnabled: v })} />;
      case 'sidebar':
        return <ToggleControl value={prefs.sidebar} onChange={(v) => window.evori.updatePrefs({ sidebar: v })} />;
      case 'sidePosition':
        return (
          <SelectControl
            value={prefs.sidePosition}
            options={[
              { value: 'left', label: 'Left' },
              { value: 'right', label: 'Right' },
            ]}
            onChange={(v) => window.evori.updatePrefs({ sidePosition: v as any })}
          />
        );
      case 'narrowStrip':
        return <ToggleControl value={prefs.narrowStrip} onChange={(v) => window.evori.updatePrefs({ narrowStrip: v })} />;
      case 'compactStrip':
        return <ToggleControl value={prefs.compactStrip} onChange={(v) => window.evori.updatePrefs({ compactStrip: v })} />;
      case 'alwaysShowAddress':
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {prefs.alwaysShowAddress && prefs.sidebar && (
              <SelectControl
                value={prefs.addressPlace}
                options={[
                  { value: 'side', label: 'Sidebar' },
                  { value: 'page', label: 'Above the page' },
                ]}
                onChange={(v) => window.evori.updatePrefs({ addressPlace: v as any })}
              />
            )}
            <ToggleControl value={prefs.alwaysShowAddress} onChange={(v) => window.evori.updatePrefs({ alwaysShowAddress: v })} />
          </div>
        );
      case 'showBookmarksBar':
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {prefs.showBookmarksBar && prefs.sidebar && (
              <SelectControl
                value={prefs.bookmarksInSidebar ? 'side' : 'top'}
                options={[
                  { value: 'top', label: 'Above page' },
                  { value: 'side', label: 'In sidebar' },
                ]}
                onChange={(v) => window.evori.updatePrefs({ bookmarksInSidebar: v === 'side' })}
              />
            )}
            <ToggleControl value={prefs.showBookmarksBar} onChange={(v) => window.evori.updatePrefs({ showBookmarksBar: v })} />
          </div>
        );
      case 'foldButton':
        return <ToggleControl value={prefs.foldButton} onChange={(v) => window.evori.updatePrefs({ foldButton: v })} />;
      case 'glyph':
        return (
          <SelectControl
            value={prefs.glyph}
            options={[
              { value: 'icons', label: 'Site icons' },
              { value: 'letters', label: 'Letters' },
            ]}
            onChange={(v) => window.evori.updatePrefs({ glyph: v as any })}
          />
        );
      case 'roomyTabs':
        return <ToggleControl value={prefs.roomyTabs} onChange={(v) => window.evori.updatePrefs({ roomyTabs: v })} />;
      case 'highContrastText':
        return <ToggleControl value={prefs.highContrastText} onChange={(v) => window.evori.updatePrefs({ highContrastText: v })} />;
      case 'reducedMotion':
        return <ToggleControl value={prefs.reducedMotion} onChange={(v) => window.evori.updatePrefs({ reducedMotion: v })} />;
      case 'showTabMemory':
        return <ToggleControl value={prefs.showTabMemory} onChange={(v) => window.evori.updatePrefs({ showTabMemory: v })} />;

      case 'newTabPlace':
        return (
          <SelectControl
            value={prefs.newTabPlace}
            options={[
              { value: 'end', label: 'At the end' },
              { value: 'next', label: 'Next to current tab' },
              { value: 'top', label: 'At the top' },
            ]}
            onChange={(v) => window.evori.updatePrefs({ newTabPlace: v as any })}
          />
        );
      case 'leaveNewTabAfterLast':
        return <ToggleControl value={prefs.leaveNewTabAfterLast} onChange={(v) => window.evori.updatePrefs({ leaveNewTabAfterLast: v })} />;
      case 'tabLifeHours':
        return (
          <SelectControl
            value={prefs.tabLifeHours}
            options={[
              { value: 0, label: 'Never' },
              { value: 12, label: 'After 12 hours' },
              { value: 24, label: 'After a day' },
              { value: 168, label: 'After a week' },
              { value: 720, label: 'After a month' },
            ]}
            onChange={(v) => window.evori.updatePrefs({ tabLifeHours: Number(v) as any })}
          />
        );
      case 'undoReopensTab':
        return <ToggleControl value={prefs.undoReopensTab} onChange={(v) => window.evori.updatePrefs({ undoReopensTab: v })} />;
      case 'sleepAfterMinutes':
        return (
          <SelectControl
            value={prefs.sleepAfterMinutes}
            options={[
              { value: 0, label: 'Never' },
              { value: 15, label: '15 minutes' },
              { value: 30, label: '30 minutes' },
              { value: 60, label: '1 hour' },
              { value: 180, label: '3 hours' },
            ]}
            onChange={(v) => window.evori.updatePrefs({ sleepAfterMinutes: Number(v) })}
          />
        );
      case 'splitView':
        return <ToggleControl value={prefs.splitView} onChange={(v) => window.evori.updatePrefs({ splitView: v })} />;
      case 'splitControls':
        return <ToggleControl value={prefs.splitControls} onChange={(v) => window.evori.updatePrefs({ splitControls: v })} />;
      case 'tabSwitcherKeys':
        return <ToggleControl value={prefs.tabSwitcherKeys} onChange={(v) => window.evori.updatePrefs({ tabSwitcherKeys: v })} />;

      case 'searchEngine':
        return (
          <SelectControl
            value={prefs.searchEngine}
            options={SEARCH_ENGINES.map((e) => ({ value: e.id, label: e.title }))}
            onChange={(v) => window.evori.updatePrefs({ searchEngine: v as SearchEngineId })}
          />
        );
      case 'searchSuggestions':
        return <ToggleControl value={prefs.searchSuggestions} onChange={(v) => window.evori.updatePrefs({ searchSuggestions: v })} />;
      case 'peekEnabled':
        return <ToggleControl value={prefs.peekEnabled} onChange={(v) => window.evori.updatePrefs({ peekEnabled: v })} />;
      case 'frontLinksBeside':
        return <ToggleControl value={prefs.frontLinksBeside} onChange={(v) => window.evori.updatePrefs({ frontLinksBeside: v })} />;
      case 'readerFollowsLook':
        return <ToggleControl value={prefs.readerFollowsLook} onChange={(v) => window.evori.updatePrefs({ readerFollowsLook: v })} />;
      case 'autoFloatVideo':
        return <ToggleControl value={prefs.autoFloatVideo} onChange={(v) => window.evori.updatePrefs({ autoFloatVideo: v })} />;
      case 'httpsOnly':
        return <ToggleControl value={prefs.httpsOnly} onChange={(v) => window.evori.updatePrefs({ httpsOnly: v })} />;

      case 'usesSpaces':
        return <ToggleControl value={prefs.usesSpaces} onChange={(v) => window.evori.updatePrefs({ usesSpaces: v })} />;
      case 'usesTabGroups':
        return <ToggleControl value={prefs.usesTabGroups} onChange={(v) => window.evori.updatePrefs({ usesTabGroups: v })} />;
      case 'pinFolders':
        return <ToggleControl value={prefs.pinFolders} onChange={(v) => window.evori.updatePrefs({ pinFolders: v })} />;
      case 'pinsPeek':
        return <ToggleControl value={prefs.pinsPeek} onChange={(v) => window.evori.updatePrefs({ pinsPeek: v })} />;
      case 'addressCommands':
        return <ToggleControl value={prefs.addressCommands} onChange={(v) => window.evori.updatePrefs({ addressCommands: v })} />;
      case 'homeGridOnNewTab':
        return <ToggleControl value={prefs.homeGridOnNewTab} onChange={(v) => window.evori.updatePrefs({ homeGridOnNewTab: v })} />;
      case 'recentOnNewTab':
        return <ToggleControl value={prefs.recentOnNewTab} onChange={(v) => window.evori.updatePrefs({ recentOnNewTab: v })} />;

      case 'offerSavePasswords':
        return <ToggleControl value={prefs.offerSavePasswords} onChange={(v) => window.evori.updatePrefs({ offerSavePasswords: v })} />;
      case 'autofillForms':
        return <ToggleControl value={prefs.autofillForms} onChange={(v) => window.evori.updatePrefs({ autofillForms: v })} />;

      case 'shieldEnabled':
        return <ToggleControl value={prefs.shieldEnabled} onChange={(v) => window.evori.updatePrefs({ shieldEnabled: v })} />;
      case 'preventCrossSiteTracking':
        return <ToggleControl value={prefs.preventCrossSiteTracking} onChange={(v) => window.evori.updatePrefs({ preventCrossSiteTracking: v })} />;
      case 'cleanCopiedLinks':
        return <ToggleControl value={prefs.cleanCopiedLinks} onChange={(v) => window.evori.updatePrefs({ cleanCopiedLinks: v })} />;
      case 'clearBrowsingHistory':
        return (
          <button
            className="evori-pill-btn"
            onClick={() => {
              setQuery('');
              setPage('privacy');
            }}
          >
            Manage…
          </button>
        );
      case 'siteNotifications':
        return <ToggleControl value={prefs.siteNotifications} onChange={(v) => window.evori.updatePrefs({ siteNotifications: v })} />;
      default:
        return null;
    }
  };

  return (
    <div style={{ display: 'flex', height: '100%', width: '100%', background: 'var(--ground)' }}>
      {/* Left Navigation Rail */}
      <div
        style={{
          width: 210,
          borderRight: '1px solid var(--hairline)',
          padding: '16px 10px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            height: 30,
            padding: '0 10px',
            borderRadius: 8,
            background: 'var(--hover)',
            border: '1px solid var(--hairline)',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <UIIcons.Search size={13} color="var(--muted)" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a setting"
            style={{
              width: '100%',
              border: 'none',
              outline: 'none',
              background: 'transparent',
              color: 'var(--ink)',
              fontSize: 12.5,
            }}
          />
        </div>

        <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {[0, 1, 2].map((block) => (
            <div key={block} style={{ marginBottom: 8, display: 'flex', flexDirection: 'column', gap: 1 }}>
              {SETTINGS_PAGES.filter((p) => p.block === block).map((p) => {
                const active = !searchResults && page === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => {
                      setQuery('');
                      setPage(p.id);
                    }}
                    style={{
                      height: 30,
                      padding: '0 10px',
                      borderRadius: 8,
                      border: 'none',
                      background: active ? 'var(--wash)' : 'transparent',
                      color: active ? 'var(--ink)' : 'var(--muted)',
                      fontWeight: active ? 500 : 400,
                      fontSize: 12.5,
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    {p.title}
                  </button>
                );
              })}
              {block < 2 && <div style={{ height: 1, background: 'var(--hairline)', margin: '6px 8px' }} />}
            </div>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '28px 36px' }}>
        <div style={{ maxWidth: 620, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 22 }}>
          {searchResults ? (
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 14px' }}>
                Results for “{query}”
              </h2>
              <div style={{ border: '1px solid var(--hairline)', borderRadius: 12, overflow: 'hidden' }}>
                {searchResults.length === 0 ? (
                  <div style={{ padding: 20, color: 'var(--muted)', textAlign: 'center' }}>
                    No matching settings
                  </div>
                ) : (
                  searchResults.map((item) => (
                    <SettingRow
                      key={item.id}
                      title={item.title}
                      detail={item.detail}
                      control={renderControl(item.id)}
                    />
                  ))
                )}
              </div>
            </div>
          ) : page === 'whatsNew' ? (
            <div>
              <h2 style={{ fontSize: 20, fontWeight: 600, margin: '0 0 12px' }}>What’s New in Evori</h2>
              <div style={{ border: '1px solid var(--hairline)', borderRadius: 12, padding: 18, lineHeight: 1.65 }}>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>Evori 1.0 for Windows 10 & Windows 11</div>
                <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--muted)', fontSize: 13 }}>
                  <li>Faithful Search Browser interface with vertical sidebar, pinned squares, tab groups, and top strip mode.</li>
                  <li>Spaces with separate cookie partitions, colors, icons, and multiple isolated Profiles.</li>
                  <li>Split View side-by-side panes, Link Peek, Small Windows, and Floating Video PiP.</li>
                  <li>Built-in Shield ad/tracker blocker, Curtain element hider, Reading Mode, and Dusk dark pages.</li>
                  <li>DPAPI-encrypted Passwords Vault and one-click importer from Chrome, Edge, Brave, and Firefox.</li>
                </ul>
              </div>
            </div>
          ) : page === 'about' ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 32, gap: 10 }}>
              <EvoriPlateIcon size={72} />
              <div style={{ fontSize: 20, fontWeight: 600, marginTop: 6 }}>Evori</div>
              <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                Version {shared.version} · Windows 10/11 (Chromium)
              </div>
              <div style={{ fontSize: 12, color: 'var(--muted)', textAlign: 'center', maxWidth: 420, marginTop: 6 }}>
                Adapted for Windows from Search Browser. User data folder:
                <div style={{ marginTop: 4, fontFamily: 'monospace', fontSize: 11 }}>{shared.userDataPath}</div>
              </div>
            </div>
          ) : page === 'themes' ? (
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 14px' }}>New Tab Background</h2>
              <div style={{ border: '1px solid var(--hairline)', borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  {(['off', 'solid', 'gradient', 'image'] as const).map((fam) => (
                    <button
                      key={fam}
                      className={`evori-pill-btn ${prefs.homeTheme === fam ? 'primary' : ''}`}
                      onClick={() => window.evori.updatePrefs({ homeTheme: fam })}
                    >
                      {fam === 'off' ? 'Off' : fam === 'solid' ? 'Solid colour' : fam === 'gradient' ? 'Gradient' : 'Image'}
                    </button>
                  ))}
                </div>

                {prefs.homeTheme === 'solid' && (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {SOLID_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        onClick={() =>
                          window.evori.updatePrefs({ homeTuning: { ...prefs.homeTuning, solid: hex } })
                        }
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 8,
                          background: hex,
                          border: prefs.homeTuning.solid === hex ? '2px solid var(--ink)' : '1px solid var(--hairline)',
                          cursor: 'pointer',
                        }}
                      />
                    ))}
                  </div>
                )}

                {prefs.homeTheme === 'gradient' && (
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    {GRADIENT_PRESETS.map((g) => (
                      <button
                        key={g.id}
                        onClick={() =>
                          window.evori.updatePrefs({
                            homeTuning: {
                              ...prefs.homeTuning,
                              gradientA: g.a,
                              gradientB: g.b,
                              angle: g.angle,
                            },
                          })
                        }
                        style={{
                          padding: '6px 12px',
                          borderRadius: 10,
                          border: '1px solid var(--hairline)',
                          background: `linear-gradient(${g.angle}deg, ${g.a}, ${g.b})`,
                          color: '#171717',
                          fontWeight: 500,
                          fontSize: 12,
                          cursor: 'pointer',
                        }}
                      >
                        {g.title}
                      </button>
                    ))}
                  </div>
                )}

                {prefs.homeTheme === 'image' && (
                  <div>
                    <button
                      className="evori-pill-btn primary"
                      onClick={() => void window.evori.chooseThemeImage()}
                    >
                      Choose Image…
                    </button>
                  </div>
                )}

                {prefs.homeTheme !== 'off' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>Intensity</span>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={prefs.homeTuning.intensity}
                      onChange={(e) =>
                        window.evori.updatePrefs({
                          homeTuning: { ...prefs.homeTuning, intensity: Number(e.target.value) },
                        })
                      }
                    />
                  </div>
                )}
              </div>
            </div>
          ) : page === 'extensions' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>Extensions</h2>
              <div style={{ border: '1px solid var(--hairline)', borderRadius: 12, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    value={extUrl}
                    onChange={(e) => setExtUrl(e.target.value)}
                    placeholder="Paste Chrome Web Store URL or 32-letter ID…"
                    style={{
                      flex: 1,
                      height: 32,
                      padding: '0 10px',
                      borderRadius: 8,
                      border: '1px solid var(--hairline)',
                      background: 'var(--hover)',
                      color: 'var(--ink)',
                      fontSize: 12.5,
                      outline: 'none',
                    }}
                  />
                  <button
                    className="evori-pill-btn primary"
                    disabled={extBusy || !extUrl.trim()}
                    onClick={async () => {
                      setExtBusy(true);
                      setExtError('');
                      try {
                        await window.evori.installExtensionUrl(extUrl);
                        setExtUrl('');
                      } catch (err: any) {
                        setExtError(err?.message || 'Failed to install extension.');
                      } finally {
                        setExtBusy(false);
                      }
                    }}
                  >
                    {extBusy ? 'Adding…' : 'Add'}
                  </button>
                  <button
                    className="evori-pill-btn"
                    onClick={() => void window.evori.addUnpackedExtension()}
                  >
                    Load Unpacked…
                  </button>
                </div>
                {extError && <div style={{ fontSize: 12, color: '#e5484d' }}>{extError}</div>}
              </div>

              <div style={{ border: '1px solid var(--hairline)', borderRadius: 12, overflow: 'hidden' }}>
                {shared.extensions.length === 0 ? (
                  <div style={{ padding: 20, textAlign: 'center', color: 'var(--muted)', fontSize: 12.5 }}>
                    No extensions installed
                  </div>
                ) : (
                  shared.extensions.map((ext) => (
                    <div
                      key={ext.id}
                      style={{
                        padding: '12px 14px',
                        borderBottom: '1px solid var(--hairline)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        {ext.iconUrl ? (
                          <img src={ext.iconUrl} alt="" width={24} height={24} style={{ borderRadius: 5 }} />
                        ) : (
                          <UIIcons.Puzzle size={20} />
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 500 }}>
                            {ext.name} <span style={{ color: 'var(--muted)', fontWeight: 400 }}>v{ext.version}</span>
                          </div>
                          {ext.description && (
                            <div style={{ fontSize: 11.5, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {ext.description}
                            </div>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button
                          className="evori-pill-btn"
                          style={{ height: 24, fontSize: 11 }}
                          onClick={() => window.evori.pinExtension(ext.id, !ext.pinned)}
                        >
                          {ext.pinned ? 'Pinned' : 'Pin'}
                        </button>
                        {!ext.fromStore && (
                          <button
                            className="evori-pill-btn"
                            style={{ height: 24, fontSize: 11 }}
                            onClick={() => window.evori.reloadExtension(ext.id)}
                          >
                            Reload
                          </button>
                        )}
                        <button
                          className="evori-pill-btn"
                          style={{ height: 24, fontSize: 11 }}
                          onClick={() => window.evori.removeExtension(ext.id)}
                        >
                          Remove
                        </button>
                        <ToggleControl
                          value={ext.enabled}
                          onChange={(v) => window.evori.toggleExtension(ext.id, v)}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : page === 'keyboard' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>Keyboard & Mouse</h2>
              <div style={{ border: '1px solid var(--hairline)', borderRadius: 12, overflow: 'hidden' }}>
                {SETTINGS_ITEMS.filter((i) => i.group === 'peek').map((item) => (
                  <SettingRow
                    key={item.id}
                    title={item.title}
                    detail={item.detail}
                    control={renderControl(item.id)}
                  />
                ))}
              </div>
              <div style={{ border: '1px solid var(--hairline)', borderRadius: 12, overflow: 'hidden' }}>
                {SHORTCUT_DEFINITIONS.map((sc) => (
                  <div
                    key={sc.id}
                    style={{
                      padding: '9px 14px',
                      borderBottom: '1px solid var(--hairline)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 12.5,
                    }}
                  >
                    <span>{sc.title}</span>
                    <kbd
                      style={{
                        padding: '2px 7px',
                        borderRadius: 6,
                        background: 'var(--hover)',
                        border: '1px solid var(--hairline)',
                        fontSize: 11.5,
                        fontFamily: 'inherit',
                      }}
                    >
                      {sc.defaultCombo}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>
                {SETTINGS_PAGES.find((p) => p.id === page)?.title}
              </h2>
              {SETTINGS_GROUPS.filter((g) => g.page === page).map((group) => {
                const items = SETTINGS_ITEMS.filter(
                  (i) =>
                    i.group === group.id &&
                    !['siteKeywords', 'profiles', 'customFilters', 'extensionsList', 'clearBrowsingHistory'].includes(i.id)
                );
                if (items.length === 0) return null;
                return (
                  <div key={group.id}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', marginBottom: 8 }}>
                      {group.title}
                    </div>
                    <div style={{ border: '1px solid var(--hairline)', borderRadius: 12, overflow: 'hidden' }}>
                      {items.map((item) => (
                        <SettingRow
                          key={item.id}
                          title={item.title}
                          detail={item.detail}
                          control={renderControl(item.id)}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}

              {/* Extra interactive sections per page */}
              {page === 'spaces' && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', marginBottom: 8 }}>
                    Profiles
                  </div>
                  <div style={{ border: '1px solid var(--hairline)', borderRadius: 12, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {shared.profiles.map((prof) => (
                      <div key={prof.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: 13, fontWeight: prof.id === winState.profileId ? 600 : 400 }}>
                          {prof.name}
                        </span>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="evori-pill-btn" style={{ height: 24, fontSize: 11 }} onClick={() => window.evori.openProfileWindow(prof.id)}>
                            Open Window
                          </button>
                          {shared.profiles.length > 1 && prof.id !== '00000000-0000-0000-0000-0000000000a1' && (
                            <button className="evori-pill-btn" style={{ height: 24, fontSize: 11 }} onClick={() => window.evori.deleteProfile(prof.id)}>
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                      <input
                        value={newProfileName}
                        onChange={(e) => setNewProfileName(e.target.value)}
                        placeholder="New profile name…"
                        style={{
                          flex: 1,
                          height: 30,
                          padding: '0 10px',
                          borderRadius: 8,
                          border: '1px solid var(--hairline)',
                          background: 'var(--hover)',
                          color: 'var(--ink)',
                          fontSize: 12.5,
                        }}
                      />
                      <button
                        className="evori-pill-btn primary"
                        onClick={async () => {
                          if (!newProfileName.trim()) return;
                          await window.evori.createProfile(newProfileName.trim());
                          setNewProfileName('');
                        }}
                      >
                        Create Profile
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {page === 'browsing' && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', marginBottom: 8 }}>
                    Site Search Shortcuts
                  </div>
                  <div style={{ border: '1px solid var(--hairline)', borderRadius: 12, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {prefs.siteKeywords.map((kw) => (
                      <div key={kw.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5 }}>
                        <span>
                          <kbd style={{ padding: '1px 6px', borderRadius: 5, background: 'var(--hover)', border: '1px solid var(--hairline)', marginRight: 8 }}>
                            {kw.keyword}
                          </kbd>
                          <strong>{kw.name}</strong> — <span style={{ color: 'var(--muted)' }}>{kw.template}</span>
                        </span>
                        <button
                          className="evori-door"
                          onClick={() =>
                            window.evori.updatePrefs({
                              siteKeywords: prefs.siteKeywords.filter((k) => k.id !== kw.id),
                            })
                          }
                        >
                          <UIIcons.Close size={12} />
                        </button>
                      </div>
                    ))}
                    <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                      <input
                        placeholder="Key (e.g. mdn)"
                        value={newKw.keyword}
                        onChange={(e) => setNewKw({ ...newKw, keyword: e.target.value })}
                        style={{ width: 90, height: 28, padding: '0 8px', borderRadius: 7, border: '1px solid var(--hairline)', background: 'var(--hover)', color: 'var(--ink)', fontSize: 12 }}
                      />
                      <input
                        placeholder="Site name"
                        value={newKw.name}
                        onChange={(e) => setNewKw({ ...newKw, name: e.target.value })}
                        style={{ width: 110, height: 28, padding: '0 8px', borderRadius: 7, border: '1px solid var(--hairline)', background: 'var(--hover)', color: 'var(--ink)', fontSize: 12 }}
                      />
                      <input
                        placeholder="https://example.com/search?q=%s"
                        value={newKw.template}
                        onChange={(e) => setNewKw({ ...newKw, template: e.target.value })}
                        style={{ flex: 1, height: 28, padding: '0 8px', borderRadius: 7, border: '1px solid var(--hairline)', background: 'var(--hover)', color: 'var(--ink)', fontSize: 12 }}
                      />
                      <button
                        className="evori-pill-btn"
                        onClick={() => {
                          if (!newKw.keyword.trim() || !newKw.template.includes('%s')) return;
                          window.evori.updatePrefs({
                            siteKeywords: [
                              ...prefs.siteKeywords,
                              {
                                id: crypto.randomUUID(),
                                keyword: newKw.keyword.trim(),
                                name: newKw.name.trim() || newKw.keyword.trim(),
                                template: newKw.template.trim(),
                              },
                            ],
                          });
                          setNewKw({ keyword: '', name: '', template: '' });
                        }}
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {page === 'privacy' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)' }}>
                        Browsing History
                      </div>
                      <button
                        className="evori-pill-btn"
                        style={{ height: 24, fontSize: 11.5 }}
                        onClick={() => window.evori.executeCommand('history.show')}
                      >
                        View History
                      </button>
                    </div>
                    <div
                      style={{
                        border: '1px solid var(--hairline)',
                        borderRadius: 12,
                        padding: 14,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 14,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink)' }}>
                            Clear browsing and search history
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                            Stored in Evori: {shared.history.length} visited{' '}
                            {shared.history.length === 1 ? 'URL' : 'URLs'} · {(shared.searchHistory || []).length} search{' '}
                            {(shared.searchHistory || []).length === 1 ? 'query' : 'queries'}
                          </div>
                        </div>
                        <button
                          className="evori-pill-btn"
                          disabled={shared.history.length === 0 && (shared.searchHistory || []).length === 0}
                          onClick={() => openClearDialog('all', true, true)}
                        >
                          Clear All History…
                        </button>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--muted)' }}>Time range</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {(
                            [
                              { id: 'hour', label: 'Last hour' },
                              { id: '24hours', label: 'Last 24 hours' },
                              { id: '7days', label: 'Last 7 days' },
                              { id: 'all', label: 'All time' },
                            ] as const
                          ).map((opt) => {
                            const active = historyRange === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                className={`evori-pill-btn ${active ? 'primary' : ''}`}
                                aria-pressed={active}
                                onClick={() => {
                                  setHistoryRange(opt.id);
                                  setClearStatus(null);
                                }}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--muted)' }}>Data to remove</div>
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            fontSize: 12.5,
                            cursor: 'pointer',
                          }}
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <input
                              type="checkbox"
                              checked={clearVisitedUrls}
                              onChange={(e) => {
                                setClearVisitedUrls(e.target.checked);
                                setClearStatus(null);
                              }}
                            />
                            <span>Visited URLs</span>
                          </span>
                          <span style={{ color: 'var(--muted)', fontSize: 11.5 }}>
                            {selectedCounts.matchingUrls} in range
                          </span>
                        </label>
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            fontSize: 12.5,
                            cursor: 'pointer',
                          }}
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <input
                              type="checkbox"
                              checked={clearSearchHistory}
                              onChange={(e) => {
                                setClearSearchHistory(e.target.checked);
                                setClearStatus(null);
                              }}
                            />
                            <span>Search history</span>
                          </span>
                          <span style={{ color: 'var(--muted)', fontSize: 11.5 }}>
                            {selectedCounts.matchingSearches} in range
                          </span>
                        </label>
                      </div>

                      <div
                        style={{
                          fontSize: 11.5,
                          color: 'var(--muted)',
                          padding: '8px 10px',
                          borderRadius: 8,
                          background: 'var(--hover)',
                        }}
                      >
                        Bookmarks, saved passwords, cookies, site permissions, and downloads are never deleted when clearing history.
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                          {clearStatus || ''}
                        </div>
                        <button
                          className="evori-pill-btn primary"
                          disabled={
                            (!clearVisitedUrls && !clearSearchHistory) ||
                            (selectedCounts.matchingUrls === 0 && selectedCounts.matchingSearches === 0)
                          }
                          onClick={() => openClearDialog(historyRange, clearVisitedUrls, clearSearchHistory)}
                        >
                          Clear Selected History…
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', marginBottom: 8 }}>
                      Custom Filter Lists
                    </div>
                    <div style={{ border: '1px solid var(--hairline)', borderRadius: 12, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {shared.customFilters.map((f) => (
                        <div key={f.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 500 }}>{f.name}</div>
                            <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{f.ruleCount} rules</div>
                          </div>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <button className="evori-pill-btn" style={{ height: 24, fontSize: 11 }} onClick={() => window.evori.removeCustomFilter(f.id)}>
                              Remove
                            </button>
                            <ToggleControl value={f.enabled} onChange={(v) => window.evori.toggleCustomFilter(f.id, v)} />
                          </div>
                        </div>
                      ))}
                      <input
                        placeholder="List name (e.g. My Rules)"
                        value={filterInput.name}
                        onChange={(e) => setFilterInput({ ...filterInput, name: e.target.value })}
                        style={{ height: 30, padding: '0 10px', borderRadius: 8, border: '1px solid var(--hairline)', background: 'var(--hover)', color: 'var(--ink)', fontSize: 12 }}
                      />
                      <textarea
                        placeholder="Paste Adblock filter rules (one per line, e.g. ||ads.example.com^ or example.com##.banner)"
                        value={filterInput.rules}
                        onChange={(e) => setFilterInput({ ...filterInput, rules: e.target.value })}
                        rows={3}
                        style={{ padding: 10, borderRadius: 8, border: '1px solid var(--hairline)', background: 'var(--hover)', color: 'var(--ink)', fontSize: 12, resize: 'vertical' }}
                      />
                      <div>
                        <button
                          className="evori-pill-btn"
                          onClick={async () => {
                            if (!filterInput.rules.trim()) return;
                            await window.evori.addCustomFilter(filterInput.name || 'Custom List', filterInput.rules);
                            setFilterInput({ name: '', rules: '' });
                          }}
                        >
                          Add Filter List
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {page === 'passwords' && (
                <div>
                  <button
                    className="evori-pill-btn primary"
                    onClick={() => window.evori.executeCommand('app.passwords')}
                  >
                    Open Saved Passwords ({shared.credentials.length})
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {pendingClear && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-history-dialog-title"
          onClick={() => !clearBusy && setPendingClear(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.42)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            zIndex: 50,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 410,
              background: 'var(--ground)',
              color: 'var(--ink)',
              border: '1px solid var(--hairline)',
              borderRadius: 14,
              padding: 20,
              boxShadow: '0 18px 42px rgba(0, 0, 0, 0.28)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div id="clear-history-dialog-title" style={{ fontSize: 15, fontWeight: 600 }}>
              Clear Browsing History?
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--muted)', lineHeight: 1.55 }}>
              You are about to permanently remove{' '}
              <strong style={{ color: 'var(--ink)' }}>
                {pendingClear.range === 'hour'
                  ? 'the last hour'
                  : pendingClear.range === '24hours'
                  ? 'the last 24 hours'
                  : pendingClear.range === '7days'
                  ? 'the last 7 days'
                  : 'all'}
              </strong>{' '}
              of your selected browsing data:
              <ul style={{ margin: '8px 0', paddingLeft: 18 }}>
                {pendingClear.includeVisitedUrls && (
                  <li>
                    {pendingClear.matchingUrls} visited {pendingClear.matchingUrls === 1 ? 'URL' : 'URLs'}
                  </li>
                )}
                {pendingClear.includeSearchHistory && (
                  <li>
                    {pendingClear.matchingSearches} search{' '}
                    {pendingClear.matchingSearches === 1 ? 'query' : 'queries'}
                  </li>
                )}
              </ul>
              Bookmarks, saved passwords, cookies, and downloads will not be deleted.
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
              <button
                type="button"
                className="evori-pill-btn"
                disabled={clearBusy}
                onClick={() => setPendingClear(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="evori-pill-btn"
                disabled={clearBusy}
                style={{
                  background: '#c8372d',
                  borderColor: '#c8372d',
                  color: '#ffffff',
                }}
                onClick={() => void confirmClearHistory()}
              >
                {clearBusy ? 'Deleting…' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
