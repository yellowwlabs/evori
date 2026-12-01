import React, { useEffect, useState } from 'react';
import { AppSharedSnapshot } from '../../shared/types';
import { EvoriPlateIcon } from './Icons';

interface DetectedBrowser {
  id: string;
  name: string;
  kind: 'chromium' | 'firefox';
  rootPath: string;
  profiles: { name: string; path: string; hasBookmarks: boolean; hasHistory: boolean; hasPasswords: boolean }[];
}

export const WelcomePanel: React.FC<{
  shared: AppSharedSnapshot;
  onFinish: () => void;
}> = ({ shared, onFinish }) => {
  const [step, setStep] = useState(0);
  const [browsers, setBrowsers] = useState<DetectedBrowser[]>([]);
  const [selectedBrowser, setSelectedBrowser] = useState<DetectedBrowser | null>(null);
  const [wantsBookmarks, setWantsBookmarks] = useState(true);
  const [wantsHistory, setWantsHistory] = useState(true);
  const [wantsPasswords, setWantsPasswords] = useState(true);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    void window.evori.detectBrowsers().then((list) => {
      setBrowsers(list || []);
      if (list && list.length > 0) setSelectedBrowser(list[0]);
    });
  }, []);

  const handleImport = async () => {
    if (!selectedBrowser || selectedBrowser.profiles.length === 0) return;
    setImporting(true);
    try {
      const p = selectedBrowser.profiles[0];
      const res = await window.evori.runImport({
        sourceId: selectedBrowser.id,
        profilePath: p.path,
        rootPath: selectedBrowser.rootPath,
        kind: selectedBrowser.kind,
        wantsBookmarks,
        wantsHistory,
        wantsPasswords,
      });
      if (res) {
        setImportStatus(
          `Imported ${res.bookmarksCount} bookmarks, ${res.historyCount} history entries, ${res.passwordsCount} passwords.`
        );
      }
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 120,
        background: 'var(--ground)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 40,
      }}
    >
      <div />
      <div style={{ maxWidth: 500, width: '100%', textAlign: 'center' }}>
        {step === 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
            <EvoriPlateIcon size={72} />
            <div style={{ fontSize: 32, fontWeight: 600, letterSpacing: '-0.02em' }}>Evori</div>
            <p style={{ fontSize: 14.5, color: 'var(--muted)', lineHeight: 1.6, maxWidth: 400, margin: 0 }}>
              A small, fast, quiet web browser for Windows. Nothing in the way — just your tabs and the page.
            </p>
          </div>
        )}

        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
            <div style={{ fontSize: 22, fontWeight: 600 }}>Bring things over</div>
            <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: 0 }}>
              Import bookmarks, history, and passwords from another browser on this PC.
            </p>
            {browsers.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--muted)', padding: 16 }}>
                No other browsers detected automatically. You can import HTML/CSV files anytime in Settings.
              </div>
            ) : (
              <div
                style={{
                  width: '100%',
                  background: 'var(--hover)',
                  borderRadius: 12,
                  padding: 14,
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {browsers.map((b) => (
                    <button
                      key={b.id}
                      className={`evori-pill-btn ${selectedBrowser?.id === b.id ? 'primary' : ''}`}
                      onClick={() => setSelectedBrowser(b)}
                    >
                      {b.name}
                    </button>
                  ))}
                </div>
                <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span>Bookmarks</span>
                  <input type="checkbox" checked={wantsBookmarks} onChange={(e) => setWantsBookmarks(e.target.checked)} />
                </label>
                <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span>History</span>
                  <input type="checkbox" checked={wantsHistory} onChange={(e) => setWantsHistory(e.target.checked)} />
                </label>
                <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span>Passwords</span>
                  <input type="checkbox" checked={wantsPasswords} onChange={(e) => setWantsPasswords(e.target.checked)} />
                </label>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                  <button className="evori-pill-btn primary" disabled={importing} onClick={() => void handleImport()}>
                    {importing ? 'Importing…' : `Import from ${selectedBrowser?.name}`}
                  </button>
                  {importStatus && <span style={{ fontSize: 12, color: 'var(--safe)' }}>{importStatus}</span>}
                </div>
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
            <div style={{ fontSize: 22, fontWeight: 600 }}>How would you like to hold it?</div>
            <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: 0 }}>
              Switch anytime with Ctrl+Shift+S.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, width: '100%' }}>
              <button
                onClick={() => window.evori.updatePrefs({ sidebar: true })}
                style={{
                  padding: 18,
                  borderRadius: 12,
                  border: `1.5px solid ${shared.prefs.sidebar ? 'var(--ink)' : 'var(--hairline)'}`,
                  background: 'var(--hover)',
                  color: 'var(--ink)',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <div style={{ fontWeight: 600, marginBottom: 4 }}>Tabs in sidebar</div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Vertical tabs down the left with pinned squares and spaces.
                </div>
              </button>
              <button
                onClick={() => window.evori.updatePrefs({ sidebar: false })}
                style={{
                  padding: 18,
                  borderRadius: 12,
                  border: `1.5px solid ${!shared.prefs.sidebar ? 'var(--ink)' : 'var(--hairline)'}`,
                  background: 'var(--hover)',
                  color: 'var(--ink)',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <div style={{ fontWeight: 600, marginBottom: 4 }}>Tabs across the top</div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Classic quiet top strip that keeps full width for the page.
                </div>
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
            <div style={{ fontSize: 22, fontWeight: 600 }}>Make Evori your default browser</div>
            <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: 0, maxWidth: 400 }}>
              Links clicked in emails, Slack, or other Windows apps will open cleanly in Evori.
            </p>
            <button
              className="evori-pill-btn primary"
              onClick={() => void window.evori.setAsDefaultBrowser()}
            >
              {shared.isDefaultBrowser ? 'Evori is your default browser ✓' : 'Set as Default Browser'}
            </button>
          </div>
        )}
      </div>

      {/* Footer */}
      <div
        style={{
          maxWidth: 500,
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <button className="evori-pill-btn" onClick={onFinish}>
          Skip
        </button>
        <div style={{ display: 'flex', gap: 6 }}>
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: i === step ? 'var(--ink)' : 'var(--faint)',
              }}
            />
          ))}
        </div>
        <button
          className="evori-pill-btn primary"
          onClick={() => {
            if (step < 3) setStep(step + 1);
            else onFinish();
          }}
        >
          {step < 3 ? 'Continue' : 'Start Browsing'}
        </button>
      </div>
    </div>
  );
};
