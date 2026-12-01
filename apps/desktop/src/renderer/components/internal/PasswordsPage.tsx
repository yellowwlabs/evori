import React, { useState } from 'react';
import { AppSharedSnapshot } from '../../../shared/types';
import { UIIcons } from '../Icons';

function generatePassword(len = 20): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*-_';
  const arr = new Uint32Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join('');
}

export const PasswordsPage: React.FC<{ shared: AppSharedSnapshot }> = ({ shared }) => {
  const [query, setQuery] = useState('');
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ host: '', username: '', password: '' });

  const q = query.trim().toLowerCase();
  const list = shared.credentials.filter(
    (c) => !q || `${c.host} ${c.username}`.toLowerCase().includes(q)
  );

  const toggleReveal = async (id: string) => {
    if (revealed[id]) {
      const next = { ...revealed };
      delete next[id];
      setRevealed(next);
      return;
    }
    const secret = await window.evori.revealCredential(id);
    if (secret !== null) setRevealed({ ...revealed, [id]: secret });
  };

  return (
    <div style={{ height: '100%', overflowY: 'auto', padding: '32px 36px', background: 'var(--ground)' }}>
      <div style={{ maxWidth: 680, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Passwords</h1>
          <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
            Encrypted locally on this PC using Windows DPAPI.
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={form.host}
            onChange={(e) => setForm({ ...form, host: e.target.value })}
            placeholder="Site (e.g. github.com)"
            style={{ flex: 1, height: 32, padding: '0 10px', borderRadius: 8, border: '1px solid var(--hairline)', background: 'var(--hover)', color: 'var(--ink)', fontSize: 12.5 }}
          />
          <input
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            placeholder="Username or email"
            style={{ flex: 1, height: 32, padding: '0 10px', borderRadius: 8, border: '1px solid var(--hairline)', background: 'var(--hover)', color: 'var(--ink)', fontSize: 12.5 }}
          />
          <input
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="Password"
            style={{ flex: 1, height: 32, padding: '0 10px', borderRadius: 8, border: '1px solid var(--hairline)', background: 'var(--hover)', color: 'var(--ink)', fontSize: 12.5 }}
          />
          <button
            className="evori-pill-btn"
            onClick={() => setForm({ ...form, password: generatePassword() })}
            title="Generate strong password"
          >
            Generate
          </button>
          <button
            className="evori-pill-btn primary"
            onClick={async () => {
              if (!form.host.trim() || !form.username.trim() || !form.password) return;
              await window.evori.saveCredential(form.host.trim(), form.username.trim(), form.password);
              setForm({ host: '', username: '', password: '' });
            }}
          >
            Save
          </button>
        </div>

        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search saved passwords"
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
              No saved passwords yet
            </div>
          ) : (
            list.map((c) => (
              <div
                key={c.id}
                style={{
                  padding: '12px 14px',
                  borderBottom: '1px solid var(--hairline)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500 }}>{c.host}</div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                    {c.username} · {revealed[c.id] ? <code style={{ color: 'var(--ink)' }}>{revealed[c.id]}</code> : '••••••••••••'}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button className="evori-pill-btn" style={{ height: 24, fontSize: 11 }} onClick={() => void toggleReveal(c.id)}>
                    {revealed[c.id] ? 'Hide' : 'Show'}
                  </button>
                  <button
                    className="evori-pill-btn"
                    style={{ height: 24, fontSize: 11 }}
                    onClick={async () => {
                      const secret = revealed[c.id] ?? (await window.evori.revealCredential(c.id));
                      if (secret) window.evori.copyText(secret);
                    }}
                  >
                    Copy
                  </button>
                  <button className="evori-door" onClick={() => window.evori.deleteCredential(c.id)}>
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
