import React from 'react';
import { AppSharedSnapshot, BrowserStateSnapshot } from '../../shared/types';
import { bareHost } from '../../shared/address';
import { UIIcons } from './Icons';

interface SiteCardProps {
  winState: BrowserStateSnapshot;
  shared: AppSharedSnapshot;
  onClose: () => void;
}

export const SiteCard: React.FC<SiteCardProps> = ({ winState, shared, onClose }) => {
  const tab = winState.tabs.find((t) => t.id === winState.activeTabId);
  if (!tab || !tab.url || tab.isBlank || tab.internalPage) return null;

  const host = bareHost(tab.url);
  const isSecure = tab.url.startsWith('https://');
  const shieldPaused = host ? shared.shieldPausedHosts.includes(host) : false;
  const veils = host ? shared.veilsByHost[host] || [] : [];
  const duskOn = host ? shared.duskSiteOverrides[host] !== false : true;
  const sitePermissions = shared.permissions.filter((p) => {
    try {
      return new URL(p.origin).hostname.replace(/^www\./, '') === host;
    } catch {
      return false;
    }
  });

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 55,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'flex-start',
        padding: 16,
      }}
    >
      <div
        style={{
          width: 310,
          background: 'var(--ground)',
          border: '1px solid var(--hairline)',
          borderRadius: 14,
          boxShadow: 'var(--shadow-menu)',
          padding: 14,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        {/* Header: Host + TLS status */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: 13.5,
                fontWeight: 600,
                color: 'var(--ink)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {host || tab.url}
            </div>
            <div
              style={{
                fontSize: 11.5,
                color: isSecure ? 'var(--safe)' : 'var(--unsafe)',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                marginTop: 2,
              }}
            >
              <UIIcons.Lock size={11} />
              <span>{isSecure ? 'Connection is private (HTTPS)' : 'Not private (HTTP)'}</span>
            </div>
          </div>
          <button className="evori-door" onClick={onClose}>
            <UIIcons.Close size={13} />
          </button>
        </div>

        <div style={{ height: 1, background: 'var(--hairline)' }} />

        {/* Quick actions: Copy, Clean Copy, Print, DevTools */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            className="evori-pill-btn"
            onClick={() => {
              window.evori.copyText(tab.url, true);
              onClose();
            }}
          >
            Copy Clean Link
          </button>
          <button
            className="evori-pill-btn"
            onClick={() => {
              window.evori.printPage(tab.id);
              onClose();
            }}
          >
            Print…
          </button>
          <button
            className="evori-pill-btn"
            onClick={() => {
              window.evori.openDevTools(tab.id);
              onClose();
            }}
          >
            Inspect
          </button>
        </div>

        {/* Page Zoom */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 12.5, color: 'var(--ink)' }}>Page zoom</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              className="evori-pill-btn"
              style={{ height: 24, padding: '0 8px' }}
              onClick={() => window.evori.setTabZoom(tab.id, Math.max(0.5, Number((tab.zoom - 0.1).toFixed(2))))}
            >
              −
            </button>
            <span style={{ fontSize: 12, minWidth: 40, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
              {Math.round(tab.zoom * 100)}%
            </span>
            <button
              className="evori-pill-btn"
              style={{ height: 24, padding: '0 8px' }}
              onClick={() => window.evori.setTabZoom(tab.id, Math.min(2.5, Number((tab.zoom + 0.1).toFixed(2))))}
            >
              +
            </button>
          </div>
        </div>

        {/* Shield Ad Blocker for this site */}
        {host && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 12.5, color: 'var(--ink)' }}>Block ads & trackers</div>
              <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                {shared.prefs.shieldEnabled
                  ? shieldPaused
                    ? 'Paused on this site'
                    : 'Active on this site'
                  : 'Globally off'}
              </div>
            </div>
            <button
              className={`evori-switch ${shared.prefs.shieldEnabled && !shieldPaused ? 'on' : ''}`}
              onClick={() => window.evori.setShieldPaused(host, !shieldPaused)}
            >
              <span className="evori-switch-knob" />
            </button>
          </div>
        )}

        {/* Keep This Site Awake */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 12.5, color: 'var(--ink)' }}>Keep this tab awake</div>
            <div style={{ fontSize: 11, color: 'var(--muted)' }}>Never sleep under idle timeout</div>
          </div>
          <button
            className={`evori-switch ${tab.keepAwake ? 'on' : ''}`}
            onClick={() => window.evori.setKeepAwake(tab.id, !tab.keepAwake)}
          >
            <span className="evori-switch-knob" />
          </button>
        </div>

        {/* Reading Mode & Dusk */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 12.5, color: 'var(--ink)' }}>Reading mode</span>
          <button
            className="evori-pill-btn"
            style={{ height: 24 }}
            onClick={() => {
              window.evori.toggleReaderMode(tab.id);
              onClose();
            }}
          >
            {tab.readerActive ? 'Exit Reader' : 'Enter Reader'}
          </button>
        </div>

        {shared.prefs.duskEnabled && host && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12.5, color: 'var(--ink)' }}>Darken page (Dusk)</span>
            <button
              className={`evori-switch ${duskOn ? 'on' : ''}`}
              onClick={() => window.evori.toggleDuskSite(host, !duskOn)}
            >
              <span className="evori-switch-knob" />
            </button>
          </div>
        )}

        {/* Curtain Hidden Elements */}
        {host && (
          <div style={{ borderTop: '1px solid var(--hairline)', paddingTop: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontSize: 12.5, color: 'var(--ink)' }}>
                Hidden elements ({veils.length})
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  className="evori-pill-btn"
                  style={{ height: 24, fontSize: 11 }}
                  onClick={() => {
                    onClose();
                    window.evori.startCurtainPicker(tab.id);
                  }}
                >
                  Hide…
                </button>
                {veils.length > 0 && (
                  <button
                    className="evori-pill-btn"
                    style={{ height: 24, fontSize: 11 }}
                    onClick={() => window.evori.clearVeilsForHost(host)}
                  >
                    Restore all
                  </button>
                )}
              </div>
            </div>
            {veils.length > 0 && (
              <div style={{ maxHeight: 90, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                {veils.map((v) => (
                  <div
                    key={v.selector}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: 11.5,
                      color: 'var(--muted)',
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {v.label}
                    </span>
                    <button
                      className="evori-door"
                      style={{ width: 20, height: 20 }}
                      title="Show element again"
                      onClick={() => window.evori.removeVeil(host, v.selector)}
                    >
                      <UIIcons.Close size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Permissions & Clear Site Data */}
        {sitePermissions.length > 0 && (
          <div style={{ borderTop: '1px solid var(--hairline)', paddingTop: 8 }}>
            <div style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 4 }}>Permissions</div>
            {sitePermissions.map((p) => (
              <div
                key={`${p.origin}-${p.permission}`}
                style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}
              >
                <span>{p.permission}</span>
                <button
                  className="evori-pill-btn"
                  style={{ height: 22, fontSize: 11 }}
                  onClick={() => window.evori.setPermission(p.origin, p.permission, !p.allowed)}
                >
                  {p.allowed ? 'Allowed' : 'Blocked'}
                </button>
              </div>
            ))}
          </div>
        )}

        {host && (
          <button
            className="evori-pill-btn"
            style={{ width: '100%', justifyContent: 'center', marginTop: 2 }}
            onClick={async () => {
              await window.evori.clearSiteData(host);
              window.evori.reloadTab(tab.id, true);
              onClose();
            }}
          >
            Clear cookies & data for {host}
          </button>
        )}
      </div>
    </div>
  );
};
