import React, { useState } from 'react';
import { AppSharedSnapshot } from '../../../shared/types';
import { UIIcons } from '../Icons';

export const DownloadsPage: React.FC<{ shared: AppSharedSnapshot }> = ({ shared }) => {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const list = shared.downloads.filter(
    (d) => !q || `${d.filename} ${d.url || ''}`.toLowerCase().includes(q)
  );

  return (
    <div style={{ height: '100%', overflowY: 'auto', padding: '32px 36px', background: 'var(--ground)' }}>
      <div style={{ maxWidth: 680, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h1 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Downloads</h1>
          <button className="evori-pill-btn" onClick={() => window.evori.clearDownloads()}>
            Clear List
          </button>
        </div>

        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search downloads"
          style={{
            height: 36,
            padding: '0 12px',
            borderRadius: 10,
            background: 'var(--hover)',
            border: '1px solid var(--hairline)',
            color: 'var(--ink)',
            fontSize: 13,
            outline: 'none',
          }}
        />

        <div style={{ border: '1px solid var(--hairline)', borderRadius: 12, overflow: 'hidden' }}>
          {list.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: 'var(--muted)' }}>
              No downloads yet
            </div>
          ) : (
            list.map((d) => {
              const pct =
                d.totalBytes > 0 ? Math.min(100, Math.round((d.receivedBytes / d.totalBytes) * 100)) : 0;
              return (
                <div
                  key={d.id}
                  style={{
                    padding: '12px 14px',
                    borderBottom: '1px solid var(--hairline)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, wordBreak: 'break-all' }}>{d.filename}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
                      {d.state === 'progressing' || d.state === 'paused'
                        ? `${d.state} · ${pct}% (${Math.round(d.receivedBytes / 1024)} KB)`
                        : `${d.state} · ${Math.round(d.receivedBytes / 1024)} KB`}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    {(d.state === 'progressing' || d.state === 'paused') && (
                      <>
                        <button className="evori-pill-btn" style={{ height: 24, fontSize: 11 }} onClick={() => window.evori.pauseResumeDownload(d.id)}>
                          {d.state === 'paused' ? 'Resume' : 'Pause'}
                        </button>
                        <button className="evori-pill-btn" style={{ height: 24, fontSize: 11 }} onClick={() => window.evori.cancelDownload(d.id)}>
                          Cancel
                        </button>
                      </>
                    )}
                    {d.state === 'completed' && (
                      <>
                        <button className="evori-pill-btn" style={{ height: 24, fontSize: 11 }} onClick={() => window.evori.openDownload(d.id)}>
                          Open
                        </button>
                        <button className="evori-pill-btn" style={{ height: 24, fontSize: 11 }} onClick={() => window.evori.revealDownload(d.id)}>
                          Show in Explorer
                        </button>
                      </>
                    )}
                    <button className="evori-door" onClick={() => window.evori.removeDownload(d.id)}>
                      <UIIcons.Close size={12} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
