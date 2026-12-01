import React, { useRef, useState } from 'react';
import {
  AppSharedSnapshot,
  BrowserStateSnapshot,
  TabGroup,
  TabRecord,
} from '../../shared/types';
import { Metrics, SPACE_COLORS } from '../../shared/design';
import { SpaceIconGlyph, UIIcons } from './Icons';
import { TabMark, tabDisplayTitle, tabMonogram } from './WindowControls';
import { AddressLine } from './Toolbar';

interface SidebarProps {
  winState: BrowserStateSnapshot;
  shared: AppSharedSnapshot;
  isFloating?: boolean;
  onOpenOmnibox: () => void;
  onOpenSiteCard: () => void;
  onOpenTabContextMenu: (tab: TabRecord, x: number, y: number) => void;
  onOpenGroupContextMenu: (group: TabGroup, x: number, y: number) => void;
  onOpenNewSpace: () => void;
  onOpenDownloadsPopover: () => void;
  onOpenProfileMenu: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  winState,
  shared,
  isFloating = false,
  onOpenOmnibox,
  onOpenSiteCard,
  onOpenTabContextMenu,
  onOpenGroupContextMenu,
  onOpenNewSpace,
  onOpenDownloadsPopover,
  onOpenProfileMenu,
}) => {
  const { prefs } = shared;
  const [liveWidth, setLiveWidth] = useState<number | null>(null);
  const [edgeHover, setEdgeHover] = useState(false);
  const [hoveredTabId, setHoveredTabId] = useState<string | null>(null);
  const [draggedTabId, setDraggedTabId] = useState<string | null>(null);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupDraft, setGroupDraft] = useState('');
  const dragStartRef = useRef<{ x: number; startW: number } | null>(null);

  const width = liveWidth ?? prefs.columnWidth;
  const isNarrowIcons = prefs.narrowStrip && width < Metrics.narrowLine;
  const actualWidth = isNarrowIcons ? Metrics.iconStripWidth : width;
  const onRight = prefs.sidePosition === 'right';

  const activeTab = winState.tabs.find((t) => t.id === winState.activeTabId);
  const spaceTabs = winState.tabs.filter((t) => t.spaceId === winState.spaceId);
  const pinnedTabs = spaceTabs.filter((t) => t.pinned);
  const unpinnedTabs = spaceTabs.filter((t) => !t.pinned);
  const ungroupedTabs = unpinnedTabs.filter((t) => !prefs.usesTabGroups || !t.groupId);
  const profileSpaces = shared.spaces.filter((s) => s.profileId === winState.profileId);
  const activeSpace = profileSpaces.find((s) => s.id === winState.spaceId) || profileSpaces[0];
  const activeDownloads = shared.downloads.filter(
    (d) => d.state === 'progressing' || d.state === 'paused'
  );

  const rowHeight = prefs.roomyTabs ? Metrics.sideRowRoomy : Metrics.sideRowCompact;
  const pinSize =
    prefs.roomyTabs && prefs.bigPinSquares ? Metrics.pinSquareRoomy : Metrics.pinSquareCompact;

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    dragStartRef.current = { x: e.clientX, startW: width };
    const onMove = (ev: MouseEvent) => {
      if (!dragStartRef.current) return;
      const delta = onRight
        ? dragStartRef.current.x - ev.clientX
        : ev.clientX - dragStartRef.current.x;
      const wanted = dragStartRef.current.startW + delta;
      if (prefs.narrowStrip && wanted < Metrics.narrowLine) {
        setLiveWidth(Metrics.narrowLine - 10);
      } else {
        setLiveWidth(Math.max(Metrics.sideMin, Math.min(Metrics.sideMax, wanted)));
      }
    };
    const onUp = (ev: MouseEvent) => {
      if (dragStartRef.current) {
        const delta = onRight
          ? dragStartRef.current.x - ev.clientX
          : ev.clientX - dragStartRef.current.x;
        const wanted = dragStartRef.current.startW + delta;
        const finalW =
          prefs.narrowStrip && wanted < Metrics.narrowLine
            ? Metrics.narrowLine - 10
            : Math.max(Metrics.sideMin, Math.min(Metrics.sideMax, wanted));
        window.evori.updatePrefs({ columnWidth: finalW });
      }
      setLiveWidth(null);
      dragStartRef.current = null;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const renderTabRow = (tab: TabRecord) => {
    const isActive = tab.id === winState.activeTabId;
    const isHovered = hoveredTabId === tab.id;
    const activeSplit =
      prefs.splitView &&
      winState.splits.find((s) => s.tabs.includes(tab.id));
    const inActiveSplit =
      activeSplit && winState.activeTabId && activeSplit.tabs.includes(winState.activeTabId);

    return (
      <div
        key={tab.id}
        draggable
        onDragStart={(e) => {
          setDraggedTabId(tab.id);
          e.dataTransfer.setData('text/plain', tab.id);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const sourceId = draggedTabId || e.dataTransfer.getData('text/plain');
          if (sourceId && sourceId !== tab.id) {
            const targetIdx = winState.tabs.findIndex((t) => t.id === tab.id);
            if (targetIdx !== -1) {
              window.evori.reorderTab(sourceId, targetIdx, tab.groupId ?? null);
            }
          }
          setDraggedTabId(null);
        }}
        onClick={() => window.evori.selectTab(tab.id)}
        onContextMenu={(e) => {
          e.preventDefault();
          onOpenTabContextMenu(tab, e.clientX, e.clientY);
        }}
        onMouseEnter={() => setHoveredTabId(tab.id)}
        onMouseLeave={() => setHoveredTabId((prev) => (prev === tab.id ? null : prev))}
        className="evori-press no-drag"
        style={{
          height: rowHeight,
          borderRadius: 8,
          padding: isNarrowIcons ? '0' : '0 8px 0 10px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: isNarrowIcons ? 'center' : 'flex-start',
          gap: 8,
          cursor: 'pointer',
          position: 'relative',
          background: isActive
            ? isFloating
              ? 'var(--g-wash)'
              : 'var(--gf-wash)'
            : inActiveSplit
            ? 'var(--gf-tile)'
            : isHovered
            ? isFloating
              ? 'var(--g-hover)'
              : 'var(--gf-hover)'
            : 'transparent',
          opacity: tab.asleep && !isActive ? 0.62 : 1,
          transition: 'background-color 120ms ease',
        }}
        title={tabDisplayTitle(tab)}
      >
        <TabMark tab={tab} glyph={prefs.glyph} size={15} />
        {!isNarrowIcons && (
          <>
            <span
              style={{
                flex: 1,
                fontSize: 12.5,
                fontWeight: isActive ? 500 : 400,
                color: isActive || prefs.highContrastText ? 'var(--ink)' : 'var(--gf-muted)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {tabDisplayTitle(tab)}
            </span>
            {tab.shy && (
              <span
                title="Private tab"
                style={{ fontSize: 10, color: 'var(--muted)', flexShrink: 0 }}
              >
                <UIIcons.EyeOff size={11} />
              </span>
            )}
            {tab.floatingVideo && (
              <span title="Playing in floating window" style={{ color: 'var(--muted)', flexShrink: 0 }}>
                <UIIcons.PiP size={11} />
              </span>
            )}
            {(tab.playing || tab.audible || tab.muted) && (
              <button
                className="evori-door"
                style={{ width: 20, height: 20 }}
                title={tab.muted ? 'Unmute tab' : 'Mute tab'}
                onClick={(e) => {
                  e.stopPropagation();
                  window.evori.toggleMuteTab(tab.id);
                }}
              >
                {tab.muted ? <UIIcons.VolumeX size={12} /> : <UIIcons.Volume2 size={12} />}
              </button>
            )}
            {(isHovered || isActive) && (
              <button
                className="evori-door"
                style={{ width: 20, height: 20, opacity: isHovered ? 0.85 : 0.45 }}
                title="Close Tab (Ctrl+W)"
                onClick={(e) => {
                  e.stopPropagation();
                  window.evori.closeTab(tab.id);
                }}
              >
                <UIIcons.Close size={12} />
              </button>
            )}
          </>
        )}
      </div>
    );
  };

  const spaceWashBg = (() => {
    if (!activeSpace) return undefined;
    if (activeSpace.gradient && activeSpace.gradient.colors.length >= 2) {
      const cols = activeSpace.gradient.colors.join(', ');
      return `linear-gradient(${activeSpace.gradient.angle}deg, ${cols})`;
    }
    if (activeSpace.colorIndex > 0 && SPACE_COLORS[activeSpace.colorIndex]) {
      return `rgba(${SPACE_COLORS[activeSpace.colorIndex].rgb}, 0.08)`;
    }
    return undefined;
  })();

  return (
    <aside
      style={{
        width: actualWidth,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        flexShrink: 0,
        padding: isNarrowIcons ? '8px 6px' : '6px 10px 10px 10px',
        background: isFloating ? 'var(--ground)' : 'var(--frame)',
        backgroundImage: !isFloating ? spaceWashBg : undefined,
        borderRadius: isFloating ? 12 : 0,
        border: isFloating ? '1px solid var(--hairline)' : undefined,
        boxShadow: isFloating ? 'var(--shadow-menu)' : undefined,
      }}
    >
      {/* Top Controls Row (Back / Forward / Reload / Fold / Profile) */}
      <div
        className="drag-region"
        style={{
          height: 36,
          display: 'flex',
          alignItems: 'center',
          justifyContent: isNarrowIcons ? 'center' : 'space-between',
          paddingLeft: isNarrowIcons ? 0 : 2,
          paddingRight: isNarrowIcons ? 0 : 2,
          flexShrink: 0,
        }}
      >
        {!isNarrowIcons ? (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              {prefs.foldButton && (
                <button
                  className="evori-door"
                  title="Fold Sidebar (Ctrl+S)"
                  onClick={() => window.evori.toggleFold()}
                >
                  <UIIcons.PanelLeftClose size={14} />
                </button>
              )}
              {prefs.showNavigationButtons && prefs.addressPlace === 'side' && (
                <>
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
                    title={activeTab?.loading ? 'Stop' : 'Reload (Ctrl+R)'}
                    onClick={() =>
                      activeTab &&
                      (activeTab.loading
                        ? window.evori.stopTab(activeTab.id)
                        : window.evori.reloadTab(activeTab.id))
                    }
                  >
                    {activeTab?.loading ? <UIIcons.Close size={13} /> : <UIIcons.Reload size={13} />}
                  </button>
                </>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              {shared.profiles.length > 1 && (
                <button
                  className="evori-door"
                  style={{ width: 'auto', padding: '0 7px', fontSize: 11, fontWeight: 500 }}
                  title="Switch Profile"
                  onClick={onOpenProfileMenu}
                >
                  {shared.profiles.find((p) => p.id === winState.profileId)?.name || 'Personal'}
                </button>
              )}
              {prefs.doorsUp && shared.extensions.filter((e) => e.enabled && e.pinned).slice(0, 2).map((ext) => (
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
            </div>
          </>
        ) : (
          <button
            className="evori-door"
            title="Unfold Sidebar"
            onClick={() => window.evori.toggleFold()}
          >
            <UIIcons.PanelLeft size={14} />
          </button>
        )}
      </div>

      {/* Inline Address Bar inside Sidebar (when enabled & set to 'side') */}
      {!isNarrowIcons && prefs.alwaysShowAddress && prefs.addressPlace === 'side' && (
        <div style={{ marginBottom: 8 }}>
          <AddressLine
            tab={activeTab}
            onOpenOmnibox={onOpenOmnibox}
            onOpenSiteCard={onOpenSiteCard}
          />
        </div>
      )}

      {/* Pinned Tabs Grid */}
      {pinnedTabs.length > 0 && (
        <div
          className="no-drag"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 4,
            paddingBottom: 8,
            marginBottom: 8,
            borderBottom: '1px solid var(--hairline)',
            justifyContent: isNarrowIcons ? 'center' : 'flex-start',
          }}
        >
          {pinnedTabs.map((tab) => {
            const isActive = tab.id === winState.activeTabId;
            return (
              <button
                key={tab.id}
                className="evori-press"
                title={tabDisplayTitle(tab)}
                onClick={() => window.evori.selectTab(tab.id)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  onOpenTabContextMenu(tab, e.clientX, e.clientY);
                }}
                style={{
                  width: isNarrowIcons ? 34 : pinSize,
                  height: isNarrowIcons ? 34 : pinSize,
                  borderRadius: 8,
                  border: 'none',
                  background: isActive ? 'var(--gf-pin-live)' : 'var(--gf-tile)',
                  color: isActive ? 'var(--ink)' : 'var(--muted)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 600,
                  transition: 'background-color 120ms ease',
                }}
              >
                {prefs.glyph === 'icons' && tab.favicon ? (
                  <img src={tab.favicon} alt="" width={16} height={16} style={{ borderRadius: 3 }} />
                ) : (
                  tabMonogram(tab)
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Scrollable Tabs & Tab Groups */}
      <div
        className="no-drag"
        style={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          paddingRight: 2,
        }}
      >
        {prefs.usesTabGroups &&
          winState.tabGroups.map((group) => {
            const members = unpinnedTabs.filter((t) => t.groupId === group.id);
            return (
              <div key={group.id} style={{ marginBottom: 4 }}>
                <div
                  onClick={() =>
                    window.evori.updateTabGroup({ id: group.id, collapsed: !group.collapsed })
                  }
                  onDoubleClick={() => {
                    setEditingGroupId(group.id);
                    setGroupDraft(group.name);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    onOpenGroupContextMenu(group, e.clientX, e.clientY);
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const sourceId = draggedTabId || e.dataTransfer.getData('text/plain');
                    if (sourceId) {
                      const targetIdx = winState.tabs.findIndex((t) => t.groupId === group.id);
                      window.evori.reorderTab(
                        sourceId,
                        targetIdx === -1 ? winState.tabs.length : targetIdx,
                        group.id
                      );
                    }
                    setDraggedTabId(null);
                  }}
                  style={{
                    height: 24,
                    padding: isNarrowIcons ? 0 : '0 8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: isNarrowIcons ? 'center' : 'space-between',
                    cursor: 'pointer',
                    color: 'var(--muted)',
                    fontSize: 11.5,
                    fontWeight: 500,
                    borderRadius: 6,
                  }}
                >
                  {editingGroupId === group.id && !isNarrowIcons ? (
                    <input
                      autoFocus
                      value={groupDraft}
                      onChange={(e) => setGroupDraft(e.target.value)}
                      onBlur={() => {
                        window.evori.updateTabGroup({ id: group.id, name: groupDraft || 'Group' });
                        setEditingGroupId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          window.evori.updateTabGroup({ id: group.id, name: groupDraft || 'Group' });
                          setEditingGroupId(null);
                        } else if (e.key === 'Escape') {
                          setEditingGroupId(null);
                        }
                      }}
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        width: '100%',
                        border: 'none',
                        outline: 'none',
                        background: 'var(--ground)',
                        color: 'var(--ink)',
                        fontSize: 11.5,
                        borderRadius: 4,
                        padding: '1px 4px',
                      }}
                    />
                  ) : isNarrowIcons ? (
                    <span title={group.name}>{(group.name[0] || 'G').toUpperCase()}</span>
                  ) : (
                    <>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 5, overflow: 'hidden' }}>
                        {group.collapsed ? <UIIcons.ChevronRight size={11} /> : <UIIcons.ChevronDown size={11} />}
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {group.name}
                        </span>
                      </span>
                      <span style={{ fontSize: 10, opacity: 0.7 }}>{members.length}</span>
                    </>
                  )}
                </div>
                {!group.collapsed && members.map(renderTabRow)}
              </div>
            );
          })}

        {ungroupedTabs.map(renderTabRow)}

        {/* + New tab row matching Search screenshot */}
        <button
          className="evori-press no-drag"
          onClick={() => window.evori.newTab({ foreground: true })}
          style={{
            height: rowHeight,
            borderRadius: 8,
            border: 'none',
            background: 'transparent',
            padding: isNarrowIcons ? 0 : '0 10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: isNarrowIcons ? 'center' : 'flex-start',
            gap: 8,
            cursor: 'pointer',
            color: 'var(--gf-muted)',
            fontSize: 12.5,
            marginTop: 2,
          }}
          title="New Tab (Ctrl+T)"
        >
          <UIIcons.Plus size={14} />
          {!isNarrowIcons && <span>New tab</span>}
        </button>
      </div>

      {/* Optional Bookmarks in Sidebar */}
      {!isNarrowIcons && prefs.showBookmarksBar && prefs.bookmarksInSidebar && (
        <div
          className="no-drag"
          style={{
            maxHeight: 150,
            overflowY: 'auto',
            borderTop: '1px solid var(--hairline)',
            paddingTop: 6,
            marginTop: 6,
          }}
        >
          {(shared.bookmarks[winState.profileId] || []).slice(0, 12).map((b) => (
            <button
              key={b.id}
              onClick={() => b.url && window.evori.newTab({ url: b.url, foreground: true })}
              style={{
                width: '100%',
                height: 24,
                border: 'none',
                background: 'transparent',
                color: 'var(--muted)',
                fontSize: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '0 8px',
                borderRadius: 6,
                cursor: 'pointer',
                textAlign: 'left',
              }}
              title={b.url || b.title}
            >
              {b.url ? <UIIcons.Globe size={12} /> : <UIIcons.Folder size={12} />}
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {b.title}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Spaces switcher row when Spaces is enabled */}
      {prefs.usesSpaces && !isNarrowIcons && (
        <div
          className="no-drag"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '6px 4px 4px',
            borderTop: '1px solid var(--hairline)',
            marginTop: 6,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 3, overflowX: 'auto' }}>
            {profileSpaces.map((sp) => {
              const selected = sp.id === winState.spaceId;
              const col = SPACE_COLORS[sp.colorIndex]?.hex || 'var(--ink)';
              return (
                <button
                  key={sp.id}
                  onClick={() => window.evori.selectSpace(sp.id)}
                  title={sp.name}
                  className="evori-door"
                  style={{
                    width: 24,
                    height: 24,
                    background: selected ? 'var(--gf-wash)' : 'transparent',
                    color: selected ? (sp.colorIndex > 0 ? col : 'var(--ink)') : 'var(--muted)',
                  }}
                >
                  <SpaceIconGlyph name={sp.icon} size={13} />
                </button>
              );
            })}
          </div>
          <button
            className="evori-door"
            style={{ width: 22, height: 22 }}
            title="New Space"
            onClick={onOpenNewSpace}
          >
            <UIIcons.Plus size={12} />
          </button>
        </div>
      )}

      {/* Footer Doors: Settings, History, Bookmarks, Downloads, Passwords */}
      <div
        className="no-drag"
        style={{
          display: 'flex',
          flexDirection: isNarrowIcons ? 'column' : 'row',
          alignItems: 'center',
          justifyContent: isNarrowIcons ? 'center' : 'space-between',
          paddingTop: 4,
          gap: 2,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: isNarrowIcons ? 'column' : 'row',
            alignItems: 'center',
            gap: 2,
          }}
        >
          <button
            className="evori-door"
            title="Settings (Ctrl+,)"
            onClick={() => window.evori.executeCommand('app.settings')}
          >
            <UIIcons.Settings size={14} />
          </button>
          <button
            className="evori-door"
            title="History (Ctrl+H)"
            onClick={() => window.evori.executeCommand('history.show')}
          >
            <UIIcons.Clock size={14} />
          </button>
          <button
            className="evori-door"
            title="Bookmarks (Ctrl+Shift+O)"
            onClick={() => window.evori.executeCommand('bookmarks.show')}
          >
            <UIIcons.BookOpen size={14} />
          </button>
          <button
            className="evori-door"
            title="Downloads (Ctrl+Shift+J)"
            style={{
              color: activeDownloads.length > 0 ? 'var(--ink)' : undefined,
            }}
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
        </div>
        {!isNarrowIcons && (
          <button
            className="evori-door"
            title="Passwords (Ctrl+Alt+L)"
            onClick={() => window.evori.executeCommand('app.passwords')}
          >
            <UIIcons.Key size={13} />
          </button>
        )}
      </div>

      {/* Edge Resize Handle */}
      {!isFloating && (
        <div
          onMouseDown={startResize}
          onMouseEnter={() => setEdgeHover(true)}
          onMouseLeave={() => setEdgeHover(false)}
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            [onRight ? 'left' : 'right']: -2,
            width: 6,
            cursor: 'col-resize',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10,
          }}
        >
          <div
            style={{
              width: 4,
              height: edgeHover ? 40 : 28,
              borderRadius: 999,
              background: edgeHover ? 'var(--muted)' : 'var(--faint)',
              opacity: edgeHover ? 1 : 0,
              transition: 'opacity 140ms ease, height 140ms ease',
            }}
          />
        </div>
      )}
    </aside>
  );
};
