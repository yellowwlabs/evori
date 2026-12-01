import React, { useEffect, useState } from 'react';
import { AppSharedSnapshot, BrowserStateSnapshot } from '../../../shared/types';
import { prettyHost } from '../../../shared/address';
import { UIIcons } from '../Icons';
import { SettingsPage } from './SettingsPage';
import { HistoryPage } from './HistoryPage';
import { BookmarksPage } from './BookmarksPage';
import { DownloadsPage } from './DownloadsPage';
import { PasswordsPage } from './PasswordsPage';

export const ArchivePage: React.FC<{ shared: AppSharedSnapshot }> = ({ shared }) => {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const list = shared.archive.filter(
    (a) => !q || `${a.title} ${a.url}`.toLowerCase().includes(q)
  );

  return (
    <div style={{ height: '100%', overflowY: 'auto', padding: '32px 36px', background: 'var(--ground)' }}>
      <div style={{ maxWidth: 680, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h1 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Archived Tabs</h1>
          <button className="evori-pill-btn" onClick={() => window.evori.clearArchive()}>
            Clear Archive
          </button>
        </div>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search archived tabs"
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
              No archived tabs yet
            </div>
          ) : (
            list.map((a) => (
              <div
                key={a.id}
                onClick={() => window.evori.restoreArchivedTab(a.id)}
                style={{
                  padding: '10px 14px',
                  borderBottom: '1px solid var(--hairline)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--hover)')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <UIIcons.Archive size={14} color="var(--muted)" />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 500 }}>{a.title}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{prettyHost(a.url)}</div>
                  </div>
                </div>
                <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>Restore</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const ImportPage: React.FC = () => {
  const [browsers, setBrowsers] = useState<any[]>([]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void window.evori.detectBrowsers().then((b) => setBrowsers(b || []));
  }, []);

  return (
    <div style={{ height: '100%', overflowY: 'auto', padding: '32px 36px', background: 'var(--ground)' }}>
      <div style={{ maxWidth: 620, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Bring Things Over</h1>
          <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
            Import bookmarks, history, and saved passwords from another browser or file on Windows.
          </div>
        </div>

        <div style={{ border: '1px solid var(--hairline)', borderRadius: 12, overflow: 'hidden' }}>
          {browsers.map((b) => (
            <div
              key={b.id}
              style={{
                padding: '14px 16px',
                borderBottom: '1px solid var(--hairline)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 500 }}>{b.name}</div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                  {b.profiles.length} profile{b.profiles.length === 1 ? '' : 's'} detected
                </div>
              </div>
              <button
                className="evori-pill-btn primary"
                disabled={busy}
                onClick={async () => {
                  const p = b.profiles[0];
                  if (!p) return;
                  setBusy(true);
                  const res = await window.evori.runImport({
                    sourceId: b.id,
                    profilePath: p.path,
                    rootPath: b.rootPath,
                    kind: b.kind,
                    wantsBookmarks: p.hasBookmarks,
                    wantsHistory: p.hasHistory,
                    wantsPasswords: p.hasPasswords,
                  });
                  setBusy(false);
                  if (res) {
                    setStatus(
                      `Imported ${res.bookmarksCount} bookmarks, ${res.historyCount} history entries, ${res.passwordsCount} passwords from ${b.name}.`
                    );
                  }
                }}
              >
                Import
              </button>
            </div>
          ))}
          <div
            style={{
              padding: '14px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 500 }}>Bookmarks HTML or Passwords CSV File</div>
              <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Import from exported browser files</div>
            </div>
            <button
              className="evori-pill-btn"
              onClick={async () => {
                const res = await window.evori.importFile();
                if (res) {
                  setStatus(
                    `Imported ${res.bookmarksCount} bookmarks and ${res.passwordsCount} passwords from file.`
                  );
                }
              }}
            >
              Choose File…
            </button>
          </div>
        </div>

        {status && <div style={{ fontSize: 13, color: 'var(--safe)' }}>{status}</div>}
      </div>
    </div>
  );
};

export const InternalPages: React.FC<{
  winState: BrowserStateSnapshot;
  shared: AppSharedSnapshot;
}> = ({ winState, shared }) => {
  const activeTab = winState.tabs.find((t) => t.id === winState.activeTabId);
  const page = activeTab?.internalPage;
  if (!page) return null;

  switch (page.kind) {
    case 'settings':
      return <SettingsPage winState={winState} shared={shared} initialSection={page.detail} />;
    case 'history':
      return <HistoryPage winState={winState} shared={shared} />;
    case 'bookmarks':
      return <BookmarksPage winState={winState} shared={shared} />;
    case 'downloads':
      return <DownloadsPage shared={shared} />;
    case 'passwords':
      return <PasswordsPage shared={shared} />;
    case 'archive':
      return <ArchivePage shared={shared} />;
    case 'import':
      return <ImportPage />;
    case 'release-notes':
      return <SettingsPage winState={winState} shared={shared} initialSection="whatsNew" />;
    default:
      return null;
  }
};
