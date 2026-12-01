import React, { useMemo, useState } from 'react';
import { AppSharedSnapshot, BrowserStateSnapshot } from '../../../shared/types';
import { prettyHost } from '../../../shared/address';
import { UIIcons } from '../Icons';

export const HistoryPage: React.FC<{
  winState: BrowserStateSnapshot;
  shared: AppSharedSnapshot;
}> = ({ winState, shared }) => {
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return shared.history
      .filter((h) => h.profileId === winState.profileId)
      .filter((h) => !q || `${h.title} ${h.url}`.toLowerCase().includes(q));
  }, [shared.history, winState.profileId, query]);

  return (
    <div style={{ height: '100%', overflowY: 'auto', padding: '32px 36px', background: 'var(--ground)' }}>
      <div style={{ maxWidth: 680, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <h1 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>History</h1>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="evori-pill-btn" onClick={() => window.evori.clearHistory('hour')}>
              Clear Last Hour
            </button>
            <button className="evori-pill-btn" onClick={() => window.evori.clearHistory('today')}>
              Clear Today
            </button>
            <button className="evori-pill-btn" onClick={() => window.evori.clearHistory('all')}>
              Clear All
            </button>
          </div>
        </div>

        <div
          style={{
            height: 36,
            padding: '0 12px',
            borderRadius: 10,
            background: 'var(--hover)',
            border: '1px solid var(--hairline)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <UIIcons.Search size={14} color="var(--muted)" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search history"
            style={{ flex: 1, border: 'none', outline: 'none', background: 'transparent', color: 'var(--ink)', fontSize: 13 }}
          />
        </div>

        <div style={{ border: '1px solid var(--hairline)', borderRadius: 12, overflow: 'hidden' }}>
          {items.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: 'var(--muted)' }}>
              {query ? 'No matching history entries' : 'Your browsing history is empty'}
            </div>
          ) : (
            items.slice(0, 200).map((entry) => (
              <div
                key={entry.id}
                onClick={() => winState.activeTabId && void window.evori.navigateTab(winState.activeTabId, entry.url)}
                style={{
                  padding: '10px 14px',
                  borderBottom: '1px solid var(--hairline)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  cursor: 'pointer',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--hover)')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  {entry.favicon ? (
                    <img src={entry.favicon} alt="" width={16} height={16} style={{ borderRadius: 3 }} />
                  ) : (
                    <UIIcons.Globe size={15} color="var(--muted)" />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {entry.title}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {prettyHost(entry.url)}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                  <span style={{ fontSize: 11, color: 'var(--muted)' }}>
                    {new Date(entry.lastVisited).toLocaleDateString()}
                  </span>
                  <button
                    className="evori-door"
                    title="Remove from history"
                    onClick={(e) => {
                      e.stopPropagation();
                      window.evori.deleteHistoryEntry(entry.id);
                    }}
                  >
                    <UIIcons.Close size={12} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
