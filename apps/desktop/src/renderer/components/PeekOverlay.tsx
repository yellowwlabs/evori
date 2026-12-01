import React, { useEffect, useRef } from 'react';
import { BrowserStateSnapshot } from '../../shared/types';
import { prettyHost } from '../../shared/address';
import { UIIcons } from './Icons';

export const PeekOverlay: React.FC<{
  winState: BrowserStateSnapshot;
  onBoundsChange: (rect: { x: number; y: number; width: number; height: number } | null) => void;
}> = ({ winState, onBoundsChange }) => {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!winState.peekTab) {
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
  }, [winState.peekTab, onBoundsChange]);

  if (!winState.peekTab) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) window.evori.closePeek();
      }}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 50,
        background: 'rgba(0,0,0,0.32)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
      }}
    >
      <div
        style={{
          width: 'min(920px, 90%)',
          height: 'min(680px, 88%)',
          background: 'var(--ground)',
          borderRadius: 14,
          border: '1px solid var(--hairline)',
          boxShadow: 'var(--shadow-menu)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: 38,
            padding: '0 12px',
            borderBottom: '1px solid var(--hairline)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <span
            style={{
              fontSize: 12,
              color: 'var(--muted)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {prettyHost(winState.peekTab.url)}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              className="evori-pill-btn"
              style={{ height: 24, fontSize: 11.5 }}
              onClick={() => window.evori.keepPeekAsTab()}
            >
              Open in Tab
            </button>
            <button
              className="evori-door"
              style={{ width: 24, height: 24 }}
              title="Close Peek (Esc)"
              onClick={() => window.evori.closePeek()}
            >
              <UIIcons.Close size={13} />
            </button>
          </div>
        </div>
        <div ref={hostRef} style={{ flex: 1, position: 'relative' }} />
      </div>
    </div>
  );
};
