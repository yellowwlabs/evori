import React, { useEffect, useRef, useState } from 'react';
import { AppSharedSnapshot, BrowserStateSnapshot } from '../../shared/types';
import { Metrics, PANEL_SITES } from '../../shared/design';
import { UIIcons } from './Icons';

export const SidePanel: React.FC<{
  winState: BrowserStateSnapshot;
  shared: AppSharedSnapshot;
  onBoundsChange: (rect: { x: number; y: number; width: number; height: number } | null) => void;
}> = ({ winState, shared, onBoundsChange }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [liveW, setLiveW] = useState<number | null>(null);
  const startRef = useRef<{ x: number; w: number } | null>(null);

  const width = liveW ?? shared.prefs.sidePanelWidth ?? Metrics.sidePanelDefault;

  useEffect(() => {
    if (!winState.sidePanel.shown || winState.sidePanel.kind !== 'site') {
      onBoundsChange(null);
      return;
    }
    const update = () => {
      if (!hostRef.current) return;
      const r = hostRef.current.getBoundingClientRect();
      onBoundsChange({
        x: Math.round(r.left),
        y: Math.round(r.top),
        width: Math.round(r.width),
        height: Math.round(r.height),
      });
    };
    update();
    const ro = new ResizeObserver(update);
    if (hostRef.current) ro.observe(hostRef.current);
    return () => ro.disconnect();
  }, [winState.sidePanel, width, onBoundsChange]);

  if (!winState.sidePanel.shown) return null;

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    startRef.current = { x: e.clientX, w: width };
    const onMove = (ev: MouseEvent) => {
      if (!startRef.current) return;
      const delta = startRef.current.x - ev.clientX;
      setLiveW(Math.max(Metrics.sidePanelMin, Math.min(Metrics.sidePanelMax, startRef.current.w + delta)));
    };
    const onUp = (ev: MouseEvent) => {
      if (startRef.current) {
        const delta = startRef.current.x - ev.clientX;
        const finalW = Math.max(Metrics.sidePanelMin, Math.min(Metrics.sidePanelMax, startRef.current.w + delta));
        window.evori.updatePrefs({ sidePanelWidth: finalW });
      }
      setLiveW(null);
      startRef.current = null;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div
      style={{
        width,
        height: '100%',
        background: 'var(--ground)',
        borderRadius: Metrics.cardRadius,
        border: '1px solid var(--card-edge)',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden',
        flexShrink: 0,
      }}
    >
      {/* Left resize grip */}
      <div
        onMouseDown={startResize}
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: -3,
          width: 6,
          cursor: 'col-resize',
          zIndex: 10,
        }}
      />

      {/* Side Panel Header */}
      <div
        style={{
          height: 36,
          padding: '0 10px',
          borderBottom: '1px solid var(--hairline)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, overflowX: 'auto' }}>
          {PANEL_SITES.map((s) => {
            const active = winState.sidePanel.kind === 'site' && winState.sidePanel.url === s.url;
            return (
              <button
                key={s.name}
                onClick={() => window.evori.openSidePanel({ kind: 'site', url: s.url, title: s.name })}
                style={{
                  height: 24,
                  padding: '0 8px',
                  borderRadius: 6,
                  border: 'none',
                  background: active ? 'var(--wash)' : 'transparent',
                  color: active ? 'var(--ink)' : 'var(--muted)',
                  fontSize: 11.5,
                  fontWeight: active ? 500 : 400,
                  cursor: 'pointer',
                }}
              >
                {s.name}
              </button>
            );
          })}
          <button
            onClick={() => window.evori.openSidePanel({ kind: 'downloads', title: 'Downloads' })}
            style={{
              height: 24,
              padding: '0 8px',
              borderRadius: 6,
              border: 'none',
              background: winState.sidePanel.kind === 'downloads' ? 'var(--wash)' : 'transparent',
              color: winState.sidePanel.kind === 'downloads' ? 'var(--ink)' : 'var(--muted)',
              fontSize: 11.5,
              fontWeight: winState.sidePanel.kind === 'downloads' ? 500 : 400,
              cursor: 'pointer',
            }}
          >
            Downloads
          </button>
        </div>
        <button
          className="evori-door"
          style={{ width: 22, height: 22 }}
          title="Close Side Panel"
          onClick={() => window.evori.closeSidePanel()}
        >
          <UIIcons.Close size={12} />
        </button>
      </div>

      {/* Side Panel Body */}
      {winState.sidePanel.kind === 'downloads' ? (
        <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {shared.downloads.length === 0 ? (
            <div style={{ color: 'var(--muted)', fontSize: 12.5, padding: 16, textAlign: 'center' }}>
              No downloads yet
            </div>
          ) : (
            shared.downloads.map((d) => (
              <div
                key={d.id}
                style={{
                  padding: 10,
                  borderRadius: 10,
                  border: '1px solid var(--hairline)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--ink)', wordBreak: 'break-all' }}>
                  {d.filename}
                </div>
                <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                  {d.state === 'completed'
                    ? `${Math.round(d.receivedBytes / 1024)} KB`
                    : `${d.state} · ${Math.round(d.receivedBytes / 1024)} KB`}
                </div>
                <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                  {d.state === 'completed' && (
                    <>
                      <button className="evori-pill-btn" style={{ height: 22, fontSize: 11 }} onClick={() => window.evori.openDownload(d.id)}>
                        Open
                      </button>
                      <button className="evori-pill-btn" style={{ height: 22, fontSize: 11 }} onClick={() => window.evori.revealDownload(d.id)}>
                        Show in Explorer
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div ref={hostRef} style={{ flex: 1, position: 'relative' }} />
      )}
    </div>
  );
};
