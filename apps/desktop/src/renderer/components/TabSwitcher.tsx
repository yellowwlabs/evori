import React, { useEffect } from 'react';
import { AppSharedSnapshot, BrowserStateSnapshot } from '../../shared/types';
import { prettyHost } from '../../shared/address';
import { TabMark, tabDisplayTitle } from './WindowControls';

interface TabSwitcherProps {
  open: boolean;
  selectedId: string | null;
  winState: BrowserStateSnapshot;
  shared: AppSharedSnapshot;
  onSelectId: (id: string) => void;
  onCommit: (id: string) => void;
  onClose: () => void;
}

export const TabSwitcher: React.FC<TabSwitcherProps> = ({
  open,
  selectedId,
  winState,
  shared,
  onSelectId,
  onCommit,
  onClose,
}) => {
  const spaceTabs = winState.tabs
    .filter((t) => t.spaceId === winState.spaceId)
    .sort((a, b) => b.lastActiveAt - a.lastActiveAt)
    .slice(0, 12);

  useEffect(() => {
    if (!open) return;
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Control' && selectedId) {
        onCommit(selectedId);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (!selectedId) return;
      if (shared.prefs.tabSwitcherKeys) {
        const k = e.key.toLowerCase();
        if (k === 'w') {
          e.preventDefault();
          window.evori.closeTab(selectedId);
        } else if (k === 'r') {
          e.preventDefault();
          window.evori.reloadTab(selectedId);
        } else if (k === 'm') {
          e.preventDefault();
          window.evori.toggleMuteTab(selectedId);
        }
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        const idx = spaceTabs.findIndex((t) => t.id === selectedId);
        if (spaceTabs.length > 0) {
          onSelectId(spaceTabs[(idx + 1) % spaceTabs.length].id);
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        const idx = spaceTabs.findIndex((t) => t.id === selectedId);
        if (spaceTabs.length > 0) {
          onSelectId(spaceTabs[(idx - 1 + spaceTabs.length) % spaceTabs.length].id);
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        onCommit(selectedId);
      }
    };
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, selectedId, spaceTabs, shared.prefs.tabSwitcherKeys, onCommit, onClose, onSelectId]);

  if (!open || spaceTabs.length === 0) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 60,
        background: 'rgba(0,0,0,0.28)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <div
        style={{
          maxWidth: 740,
          width: '100%',
          background: 'var(--ground)',
          border: '1px solid var(--hairline)',
          borderRadius: 16,
          boxShadow: 'var(--shadow-menu)',
          padding: 14,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))',
          gap: 8,
        }}
      >
        {spaceTabs.map((tab) => {
          const picked = tab.id === selectedId;
          return (
            <div
              key={tab.id}
              onMouseEnter={() => onSelectId(tab.id)}
              onClick={() => onCommit(tab.id)}
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                background: picked ? 'var(--wash)' : 'var(--hover)',
                border: `1.5px solid ${picked ? 'var(--ink)' : 'transparent'}`,
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <TabMark tab={tab} glyph={shared.prefs.glyph} size={15} />
                <span
                  style={{
                    fontSize: 12.5,
                    fontWeight: 500,
                    color: 'var(--ink)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {tabDisplayTitle(tab)}
                </span>
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--muted)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {tab.url ? prettyHost(tab.url) : 'New Tab'}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
