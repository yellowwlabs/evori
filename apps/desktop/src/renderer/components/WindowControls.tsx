import React from 'react';
import { GlyphMode, TabRecord } from '../../shared/types';
import { prettyHost } from '../../shared/address';
import { UIIcons } from './Icons';

export const WindowsCaptionButtons: React.FC<{ isMaximized: boolean }> = ({ isMaximized }) => (
  <div className="no-drag" style={{ display: 'flex', alignItems: 'center', gap: 1 }}>
    <button
      className="win-caption-btn"
      title="Minimize"
      aria-label="Minimize"
      onClick={() => window.evori.windowMinimize()}
    >
      <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
        <line x1="1" y1="5" x2="9" y2="5" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    </button>
    <button
      className="win-caption-btn"
      title={isMaximized ? 'Restore' : 'Maximize'}
      aria-label={isMaximized ? 'Restore' : 'Maximize'}
      onClick={() => window.evori.windowMaximize()}
    >
      {isMaximized ? (
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <rect x="2.5" y="1" width="6.5" height="6.5" stroke="currentColor" strokeWidth="1.1" />
          <path d="M1 3.5V9H6.5" stroke="currentColor" strokeWidth="1.1" />
        </svg>
      ) : (
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <rect x="1.5" y="1.5" width="7" height="7" stroke="currentColor" strokeWidth="1.1" />
        </svg>
      )}
    </button>
    <button
      className="win-caption-btn close"
      title="Close"
      aria-label="Close"
      onClick={() => window.evori.windowClose()}
    >
      <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
        <line x1="1.5" y1="1.5" x2="8.5" y2="8.5" stroke="currentColor" strokeWidth="1.2" />
        <line x1="8.5" y1="1.5" x2="1.5" y2="8.5" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    </button>
  </div>
);

export function tabDisplayTitle(tab: TabRecord): string {
  if (tab.customTitle) return tab.customTitle;
  if (tab.title) return tab.title;
  if (tab.url) return prettyHost(tab.url);
  return 'New Tab';
}

export function tabMonogram(tab: TabRecord): string {
  const name = tab.isBlank ? 'N' : tab.title || prettyHost(tab.url || '') || 'S';
  const clean = name.replace(/^www\./i, '').trim();
  return (clean[0] || 'S').toUpperCase();
}

export const TabMark: React.FC<{
  tab: TabRecord;
  glyph: GlyphMode;
  size?: number;
}> = ({ tab, glyph, size = 15 }) => {
  if (tab.loading) {
    return (
      <span
        className="spin-slow"
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          border: '1.5px solid var(--faint)',
          borderTopColor: 'var(--ink)',
          display: 'inline-block',
          flexShrink: 0,
        }}
      />
    );
  }

  if (tab.internalPage) {
    const kind = tab.internalPage.kind;
    const iconSize = Math.max(12, size - 1);
    const color = 'var(--muted)';
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: size, height: size, color, flexShrink: 0 }}>
        {kind === 'settings' && <UIIcons.Settings size={iconSize} />}
        {kind === 'history' && <UIIcons.Clock size={iconSize} />}
        {kind === 'downloads' && <UIIcons.Downloads size={iconSize} />}
        {kind === 'bookmarks' && <UIIcons.BookOpen size={iconSize} />}
        {kind === 'passwords' && <UIIcons.Key size={iconSize} />}
        {kind === 'archive' && <UIIcons.Archive size={iconSize} />}
        {kind === 'import' && <UIIcons.Download size={iconSize} />}
        {kind === 'release-notes' && <UIIcons.Sparkles size={iconSize} />}
      </span>
    );
  }

  if (glyph === 'icons' && tab.favicon) {
    return (
      <img
        src={tab.favicon}
        alt=""
        width={size}
        height={size}
        style={{
          width: size,
          height: size,
          borderRadius: 3,
          objectFit: 'contain',
          flexShrink: 0,
        }}
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = 'none';
        }}
      />
    );
  }

  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: 4,
        background: 'var(--gf-tile)',
        color: 'var(--muted)',
        fontSize: Math.max(9, Math.round(size * 0.65)),
        fontWeight: 600,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {tabMonogram(tab)}
    </span>
  );
};
