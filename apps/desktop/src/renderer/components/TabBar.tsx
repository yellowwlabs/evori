import React, { useState } from 'react';
import { AppSharedSnapshot, BrowserStateSnapshot, TabRecord } from '../../shared/types';
import { Metrics, SPACE_COLORS } from '../../shared/design';
import { SpaceIconGlyph, UIIcons } from './Icons';
import { TabMark, WindowsCaptionButtons, tabDisplayTitle, tabMonogram } from './WindowControls';
import { AddressLine } from './Toolbar';

interface TabBarProps {
  winState: BrowserStateSnapshot;
  shared: AppSharedSnapshot;
  onOpenOmnibox: () => void;
  onOpenSiteCard: () => void;
  onOpenTabContextMenu: (tab: TabRecord, x: number, y: number) => void;
  onOpenDownloadsPopover: () => void;
}

export const TabBar: React.FC<TabBarProps> = ({
  winState,
  shared,
  onOpenOmnibox,
  onOpenSiteCard,
  onOpenTabContextMenu,
  onOpenDownloadsPopover,
}) => {
  const { prefs } = shared;
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const height = prefs.compactStrip ? Metrics.compactStripHeight : Metrics.stripHeight;
  const activeTab = winState.tabs.find((t) => t.id === winState.activeTabId);
  const spaceTabs = winState.tabs.filter((t) => t.spaceId === winState.spaceId);
  const pinnedTabs = spaceTabs.filter((t) => t.pinned);
  const unpinnedTabs = spaceTabs.filter((t) => !t.pinned);
  const profileSpaces = shared.spaces.filter((s) => s.profileId === winState.profileId);
  const activeSpace = profileSpaces.find((s) => s.id === winState.spaceId);

  return (
    <header
      className="drag-region"
      style={{
        height,
        width: '100%',
        background: 'var(--ground)',
        borderBottom: '1px solid var(--hairline)',
        display: 'flex',
        alignItems: 'center',
        padding: '0 8px 0 12px',
        gap: 6,
        flexShrink: 0,
      }}
    >
      {/* Navigation controls */}
      {prefs.navigationLeft && prefs.showNavigationButtons && (
        <div className="no-drag" style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <button
            className="evori-door"
            disabled={!activeTab?.canGoBack}
            title="Back (Alt+Left)"
            onClick={() => activeTab && window.evori.goBack(activeTab.id)}
          >
            <UIIcons.ArrowLeft size={14} />
          </button>
          <button
            className="evori-door"
            disabled={!activeTab?.canGoForward}
            title="Forward (Alt+Right)"
            onClick={() => activeTab && window.evori.goForward(activeTab.id)}
          >
            <UIIcons.ArrowRight size={14} />
          </button>
          <button
            className="evori-door"
            disabled={!activeTab || activeTab.isBlank}
            title="Reload (Ctrl+R)"
            onClick={() => activeTab && window.evori.reloadTab(activeTab.id)}
          >
            <UIIcons.Reload size={13} />
          </button>
        </div>
      )}

      {/* Space dot */}
      {prefs.usesSpaces && activeSpace && (
        <button
          className="evori-door no-drag"
          title={`Space: ${activeSpace.name}`}
          style={{
            color:
              activeSpace.colorIndex > 0 ? SPACE_COLORS[activeSpace.colorIndex]?.hex : 'var(--muted)',
          }}
          onClick={() => {
            const idx = profileSpaces.findIndex((s) => s.id === activeSpace.id);
            const next = profileSpaces[(idx + 1) % profileSpaces.length];
            if (next) window.evori.selectSpace(next.id);
          }}
        >
          <SpaceIconGlyph name={activeSpace.icon} size={13} />
        </button>
      )}

      {/* Optional inline AddressLine */}
      {prefs.alwaysShowAddress && (
        <div
          className="no-drag"
          style={{
            width: prefs.addressWidth === 'medium' ? 320 : 210,
            flexShrink: 0,
          }}
        >
          <AddressLine
            tab={activeTab}
            onOpenOmnibox={onOpenOmnibox}
            onOpenSiteCard={onOpenSiteCard}
          />
        </div>
      )}

      {/* Pinned squares + Scrolling Tab Run */}
      <div
        className="no-drag"
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          gap: 3,
          overflowX: 'auto',
          overflowY: 'hidden',
          scrollbarWidth: 'none',
        }}
      >
        {pinnedTabs.map((tab) => {
          const isActive = tab.id === winState.activeTabId;
          return (
            <button
              key={tab.id}
              onClick={() => window.evori.selectTab(tab.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                onOpenTabContextMenu(tab, e.clientX, e.clientY);
              }}
              title={tabDisplayTitle(tab)}
              style={{
                width: Metrics.pinWidth,
                height: 28,
                borderRadius: 8,
                border: 'none',
                background: isActive ? 'var(--g-pin-live)' : 'var(--g-tile)',
                color: 'var(--ink)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                fontSize: 11.5,
                fontWeight: 600,
                flexShrink: 0,
              }}
            >
              {prefs.glyph === 'icons' && tab.favicon ? (
                <img src={tab.favicon} alt="" width={15} height={15} style={{ borderRadius: 3 }} />
              ) : (
                tabMonogram(tab)
              )}
            </button>
          );
        })}

        {pinnedTabs.length > 0 && unpinnedTabs.length > 0 && (
          <div style={{ width: 1, height: 16, background: 'var(--hairline)', margin: '0 3px', flexShrink: 0 }} />
        )}

        {unpinnedTabs.map((tab) => {
          const isActive = tab.id === winState.activeTabId;
          const isHovered = hoveredId === tab.id;
          return (
            <div
              key={tab.id}
              draggable
              onDragStart={(e) => {
                setDraggedId(tab.id);
                e.dataTransfer.setData('text/plain', tab.id);
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const src = draggedId || e.dataTransfer.getData('text/plain');
                if (src && src !== tab.id) {
                  const idx = winState.tabs.findIndex((t) => t.id === tab.id);
                  if (idx !== -1) window.evori.reorderTab(src, idx);
                }
                setDraggedId(null);
              }}
              onClick={() => window.evori.selectTab(tab.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                onOpenTabContextMenu(tab, e.clientX, e.clientY);
              }}
              onMouseEnter={() => setHoveredId(tab.id)}
              onMouseLeave={() => setHoveredId((prev) => (prev === tab.id ? null : prev))}
              style={{
                height: 28,
                minWidth: 36,
                maxWidth: Metrics.tabWidth,
                flex: '1 1 186px',
                borderRadius: 8,
                padding: '0 7px 0 10px',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                cursor: 'pointer',
                background: isActive
                  ? 'var(--wash)'
                  : isHovered
                  ? 'var(--hover)'
                  : 'transparent',
                transition: 'background-color 120ms ease',
              }}
              title={tabDisplayTitle(tab)}
            >
              <TabMark tab={tab} glyph={prefs.glyph} size={14} />
              <span
                style={{
                  flex: 1,
                  fontSize: 12.5,
                  fontWeight: isActive ? 500 : 400,
                  color: isActive || prefs.highContrastText ? 'var(--ink)' : 'var(--muted)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {tabDisplayTitle(tab)}
              </span>
              {(isHovered || isActive) && (
                <button
                  className="evori-door"
                  style={{ width: 18, height: 18 }}
                  title="Close Tab"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.evori.closeTab(tab.id);
                  }}
                >
                  <UIIcons.Close size={11} />
                </button>
              )}
            </div>
          );
        })}

        <button
          className="evori-door"
          style={{ width: Metrics.plusWidth, height: 28 }}
          title="New Tab (Ctrl+T)"
          onClick={() => window.evori.newTab({ foreground: true })}
        >
          <UIIcons.Plus size={14} />
        </button>
      </div>

      {/* Right actions + Windows caption controls */}
      <div className="no-drag" style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
        {shared.extensions
          .filter((e) => e.enabled && e.pinned)
          .slice(0, 3)
          .map((ext) => (
            <button
              key={ext.id}
              className="evori-door"
              title={ext.name}
              onClick={() => window.evori.openExtensionPopup(ext.id)}
            >
              {ext.iconUrl ? (
                <img src={ext.iconUrl} alt="" width={14} height={14} style={{ borderRadius: 3 }} />
              ) : (
                <UIIcons.Puzzle size={13} />
              )}
            </button>
          ))}
        <button
          className="evori-door"
          title="Downloads (Ctrl+Shift+J)"
          onClick={() => {
            if (prefs.openDownloads === 'panel') {
              window.evori.openSidePanel({ kind: 'downloads', title: 'Downloads' });
            } else if (prefs.openDownloads === 'popover') {
              onOpenDownloadsPopover();
            } else {
              window.evori.executeCommand('history.downloads');
            }
          }}
        >
          <UIIcons.Downloads size={14} />
        </button>
        <button
          className="evori-door"
          title="Settings (Ctrl+,)"
          onClick={() => window.evori.executeCommand('app.settings')}
        >
          <UIIcons.Settings size={14} />
        </button>
        <WindowsCaptionButtons isMaximized={winState.isMaximized} />
      </div>
    </header>
  );
};
