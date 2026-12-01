import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppSharedSnapshot,
  BrowserStateSnapshot,
  CredentialEntry,
  TabGroup,
  TabRecord,
} from '../shared/types';
import { Metrics } from '../shared/design';
import { editableAddress, prettyHost } from '../shared/address';
import { Sidebar } from './components/Sidebar';
import { TabBar } from './components/TabBar';
import { BookmarksBar, TopWindowBar } from './components/Toolbar';
import { Omnibox } from './components/Omnibox';
import { FindBar } from './components/FindBar';
import { SiteCard } from './components/SiteCard';
import { TabSwitcher } from './components/TabSwitcher';
import { PeekOverlay } from './components/PeekOverlay';
import { SidePanel } from './components/SidePanel';
import { ContextMenu, ContextMenuItem } from './components/ContextMenu';
import {
  DownloadsPopover,
  NewSpaceModal,
  SavePasswordBanner,
} from './components/SpaceModals';
import { WelcomePanel } from './components/WelcomePanel';
import { InternalPages } from './components/internal/InternalPages';

export const App: React.FC = () => {
  const [winState, setWinState] = useState<BrowserStateSnapshot | null>(null);
  const [shared, setShared] = useState<AppSharedSnapshot | null>(null);

  const [omniboxOpen, setOmniboxOpen] = useState(false);
  const [omniboxInitial, setOmniboxInitial] = useState('');
  const [siteCardOpen, setSiteCardOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switcherSelectedId, setSwitcherSelectedId] = useState<string | null>(null);
  const [newSpaceOpen, setNewSpaceOpen] = useState(false);
  const [downloadsOpen, setDownloadsOpen] = useState(false);
  const [foldedHoverOpen, setFoldedHoverOpen] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; items: ContextMenuItem[] } | null>(null);
  const [savePasswordOffer, setSavePasswordOffer] = useState<{ host: string; username: string; password: string } | null>(null);
  const [autofillOffer, setAutofillOffer] = useState<{ tabId: string; host: string; matches: CredentialEntry[] } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [renamingTab, setRenamingTab] = useState<TabRecord | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const stageRef = useRef<HTMLDivElement>(null);
  const sidePanelRectRef = useRef<{ x: number; y: number; width: number; height: number } | null>(null);
  const peekRectRef = useRef<{ x: number; y: number; width: number; height: number } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  useEffect(() => {
    void window.evori.getInitialState().then((res) => {
      if (res?.window) setWinState(res.window);
      if (res?.shared) setShared(res.shared);
    });
    const unsubWin = window.evori.onWindowState((s) => setWinState(s));
    const unsubShared = window.evori.onSharedState((s) => setShared(s));
    const unsubUi = window.evori.onUiAction((act) => {
      switch (act.type) {
        case 'focus-omnibox':
          setWinState((cur) => {
            const active = cur?.tabs.find((t) => t.id === cur.activeTabId);
            setOmniboxInitial(active?.url ? editableAddress(active.url) : '');
            setOmniboxOpen(true);
            return cur;
          });
          break;
        case 'focus-tab-search':
          setOmniboxInitial('');
          setOmniboxOpen(true);
          break;
        case 'open-find':
          setWinState((cur) => {
            if (!cur) return cur;
            window.evori.findInPage(cur.findState.needle || '', { forward: true });
            return cur;
          });
          break;
        case 'open-new-space':
          setNewSpaceOpen(true);
          break;
        case 'toggle-downloads-popover':
          setDownloadsOpen((o) => !o);
          break;
        case 'offer-save-password':
          setSavePasswordOffer(act.payload);
          break;
        case 'offer-autofill':
          setAutofillOffer(act.payload);
          break;
        case 'toast':
          if (typeof act.payload === 'string') showToast(act.payload);
          break;
        case 'tab-switcher-step':
          setWinState((cur) => {
            if (!cur) return cur;
            const list = cur.tabs
              .filter((t) => t.spaceId === cur.spaceId)
              .sort((a, b) => b.lastActiveAt - a.lastActiveAt);
            if (list.length === 0) return cur;
            setSwitcherOpen(true);
            setSwitcherSelectedId((prev) => {
              const curIdx = prev ? list.findIndex((t) => t.id === prev) : 0;
              const delta = act.payload?.reverse ? -1 : 1;
              const nextIdx = (curIdx + delta + list.length) % list.length;
              return list[nextIdx].id;
            });
            return cur;
          });
          break;
        case 'escape':
          setOmniboxOpen(false);
          setSiteCardOpen(false);
          setSwitcherOpen(false);
          setCtxMenu(null);
          setDownloadsOpen(false);
          setAutofillOffer(null);
          break;
      }
    });

    return () => {
      unsubWin();
      unsubShared();
      unsubUi();
    };
  }, [showToast]);

  // Apply theme & reduced motion
  useEffect(() => {
    if (!winState || !shared) return;
    document.documentElement.setAttribute('data-theme', winState.effectiveDark ? 'dark' : 'light');
    if (shared.prefs.reducedMotion) {
      document.documentElement.classList.add('reduced-motion');
    } else {
      document.documentElement.classList.remove('reduced-motion');
    }
  }, [winState, shared]);

  const activeTab = winState?.tabs.find((t) => t.id === winState.activeTabId);

  // Sync exact stage bounds to Electron WebContentsView manager
  const overlayBlocking = Boolean(
    !shared?.prefs.welcomed ||
      omniboxOpen ||
      siteCardOpen ||
      switcherOpen ||
      newSpaceOpen ||
      downloadsOpen ||
      ctxMenu ||
      renamingTab ||
      foldedHoverOpen
  );

  const syncBounds = useCallback(() => {
    if (!stageRef.current) return;
    const r = stageRef.current.getBoundingClientRect();
    window.evori.setStageBounds({
      x: Math.round(r.left),
      y: Math.round(r.top),
      width: Math.round(r.width),
      height: Math.round(r.height),
      sidePanel: sidePanelRectRef.current,
      peek: peekRectRef.current,
      overlayBlocking,
    });
  }, [overlayBlocking]);

  useEffect(() => {
    syncBounds();
    const ro = new ResizeObserver(syncBounds);
    if (stageRef.current) ro.observe(stageRef.current);
    window.addEventListener('resize', syncBounds);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncBounds);
    };
  }, [syncBounds, winState?.folded, winState?.sidePanel.shown, shared?.prefs.sidebar, shared?.prefs.columnWidth, shared?.prefs.showBookmarksBar, shared?.prefs.alwaysShowAddress]);

  if (!winState || !shared) {
    return <div style={{ width: '100%', height: '100%', background: 'var(--frame)' }} />;
  }

  const { prefs } = shared;
  const activeSplit =
    prefs.splitView && winState.activeTabId
      ? winState.splits.find((s) => s.tabs.includes(winState.activeTabId!))
      : undefined;

  const openOmniboxForCurrent = () => {
    setOmniboxInitial(activeTab?.url ? editableAddress(activeTab.url) : '');
    setOmniboxOpen(true);
  };

  const openTabContextMenu = (tab: TabRecord, x: number, y: number) => {
    const profileSpaces = shared.spaces.filter((s) => s.profileId === winState.profileId);
    const items: ContextMenuItem[] = [
      { label: tab.pinned ? 'Unpin Tab' : 'Pin Tab', onClick: () => window.evori.togglePinTab(tab.id) },
      { label: 'Duplicate Tab', shortcut: 'Ctrl+D', onClick: () => window.evori.duplicateTab(tab.id) },
      {
        label: 'Rename Tab…',
        onClick: () => {
          setRenamingTab(tab);
          setRenameDraft(tab.customTitle || tab.title || '');
        },
      },
      { label: 'Reload', shortcut: 'Ctrl+R', onClick: () => window.evori.reloadTab(tab.id) },
      { label: tab.muted ? 'Unmute Tab' : 'Mute Tab', onClick: () => window.evori.toggleMuteTab(tab.id) },
      { separator: true },
      {
        label: 'Split Current Page',
        shortcut: 'Ctrl+Alt+N',
        disabled: !prefs.splitView,
        onClick: () => {
          if (winState.activeTabId && winState.activeTabId !== tab.id) {
            window.evori.splitTab(winState.activeTabId, tab.id);
          } else {
            window.evori.splitTab(tab.id);
          }
        },
      },
      {
        label: 'Add to New Group',
        disabled: tab.pinned || !prefs.usesTabGroups,
        onClick: () => window.evori.createTabGroup('Group', tab.id),
      },
      {
        label: 'Open in Small Window',
        disabled: !tab.url || tab.isBlank,
        onClick: () => tab.url && window.evori.openExternalLittle(tab.url),
      },
      {
        label: 'Copy Clean Link',
        disabled: !tab.url,
        onClick: () => tab.url && window.evori.copyText(tab.url, true),
      },
      { separator: true },
      ...profileSpaces
        .filter((s) => s.id !== tab.spaceId)
        .map((s) => ({
          label: `Move to ${s.name}`,
          onClick: () => window.evori.moveTabToSpace(tab.id, s.id),
        })),
      ...(profileSpaces.length > 1 ? [{ separator: true }] : []),
      {
        label: tab.keepAwake ? 'Allow Tab to Sleep' : 'Keep This Site Awake',
        onClick: () => window.evori.setKeepAwake(tab.id, !tab.keepAwake),
      },
      { label: 'Close Tab', shortcut: 'Ctrl+W', onClick: () => window.evori.closeTab(tab.id) },
      { label: 'Close Other Tabs', onClick: () => window.evori.closeOtherTabs(tab.id) },
      { label: 'Close Tabs Below', onClick: () => window.evori.closeTabsBelow(tab.id) },
    ];
    setCtxMenu({ x, y, items });
  };

  const openGroupContextMenu = (group: TabGroup, x: number, y: number) => {
    setCtxMenu({
      x,
      y,
      items: [
        {
          label: 'New Tab in Group',
          onClick: () => void window.evori.newTab({ foreground: true, groupId: group.id }),
        },
        {
          label: group.collapsed ? 'Expand Group' : 'Collapse Group',
          onClick: () => window.evori.updateTabGroup({ id: group.id, collapsed: !group.collapsed }),
        },
        { separator: true },
        {
          label: 'Delete Group (Keep Tabs)',
          danger: true,
          onClick: () => window.evori.deleteTabGroup(group.id),
        },
      ],
    });
  };

  const openProfileMenu = () => {
    setCtxMenu({
      x: 160,
      y: 44,
      items: [
        ...shared.profiles.map((p) => ({
          label: p.id === winState.profileId ? `${p.name} ✓` : p.name,
          onClick: () => window.evori.openProfileWindow(p.id),
        })),
        { separator: true },
        {
          label: 'Manage Profiles…',
          onClick: () => window.evori.executeCommand('app.settings'),
        },
      ],
    });
  };

  // New Tab Theme Background
  const homeThemeStyle = (): React.CSSProperties => {
    if (prefs.homeTheme === 'off') return { background: 'var(--ground)' };
    const alpha = Math.max(0.1, Math.min(1, prefs.homeTuning.intensity));
    if (prefs.homeTheme === 'solid') {
      return {
        background: `color-mix(in srgb, ${prefs.homeTuning.solid} ${Math.round(alpha * 100)}%, var(--ground))`,
      };
    }
    if (prefs.homeTheme === 'gradient') {
      return {
        background: `linear-gradient(${prefs.homeTuning.angle}deg, ${prefs.homeTuning.gradientA}, ${prefs.homeTuning.gradientB})`,
        opacity: alpha,
      };
    }
    if (prefs.homeTheme === 'image' && prefs.homeTuning.imagePath) {
      return {
        backgroundImage: `url(${prefs.homeTuning.imagePath})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        opacity: alpha,
      };
    }
    return { background: 'var(--ground)' };
  };

  const sidebarOnRight = prefs.sidePosition === 'right';
  const showSidebar = prefs.sidebar && !winState.folded && !winState.isFullScreen;
  const showTopTabBar = !prefs.sidebar && !winState.isFullScreen;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        background: prefs.sidebar ? 'var(--frame)' : 'var(--ground)',
        position: 'relative',
      }}
    >
      {/* Top Tab Strip mode */}
      {showTopTabBar && (
        <TabBar
          winState={winState}
          shared={shared}
          onOpenOmnibox={openOmniboxForCurrent}
          onOpenSiteCard={() => setSiteCardOpen((o) => !o)}
          onOpenTabContextMenu={openTabContextMenu}
          onOpenDownloadsPopover={() => setDownloadsOpen((o) => !o)}
        />
      )}

      {/* Main horizontal body */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: sidebarOnRight ? 'row-reverse' : 'row',
          position: 'relative',
        }}
      >
        {showSidebar && (
          <Sidebar
            winState={winState}
            shared={shared}
            onOpenOmnibox={openOmniboxForCurrent}
            onOpenSiteCard={() => setSiteCardOpen((o) => !o)}
            onOpenTabContextMenu={openTabContextMenu}
            onOpenGroupContextMenu={openGroupContextMenu}
            onOpenNewSpace={() => setNewSpaceOpen(true)}
            onOpenDownloadsPopover={() => setDownloadsOpen((o) => !o)}
            onOpenProfileMenu={openProfileMenu}
          />
        )}

        {/* Folded edge hover trigger */}
        {prefs.sidebar && winState.folded && !winState.isFullScreen && (
          <div
            onMouseEnter={() => setFoldedHoverOpen(true)}
            style={{
              position: 'absolute',
              top: 32,
              bottom: 8,
              [sidebarOnRight ? 'right' : 'left']: 0,
              width: 8,
              zIndex: 65,
            }}
          />
        )}

        {foldedHoverOpen && winState.folded && (
          <div
            onMouseLeave={() => setFoldedHoverOpen(false)}
            style={{
              position: 'absolute',
              top: 32,
              bottom: 8,
              [sidebarOnRight ? 'right' : 'left']: 8,
              zIndex: 70,
            }}
          >
            <Sidebar
              winState={winState}
              shared={shared}
              isFloating
              onOpenOmnibox={() => {
                setFoldedHoverOpen(false);
                openOmniboxForCurrent();
              }}
              onOpenSiteCard={() => {
                setFoldedHoverOpen(false);
                setSiteCardOpen(true);
              }}
              onOpenTabContextMenu={openTabContextMenu}
              onOpenGroupContextMenu={openGroupContextMenu}
              onOpenNewSpace={() => setNewSpaceOpen(true)}
              onOpenDownloadsPopover={() => setDownloadsOpen(true)}
              onOpenProfileMenu={openProfileMenu}
            />
          </div>
        )}

        {/* Right/Center Area: TopWindowBar + BookmarksBar + Stage Card + SidePanel */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            paddingRight: prefs.sidebar && !sidebarOnRight && !winState.isFullScreen ? Metrics.cardGap : 0,
            paddingLeft:
              prefs.sidebar && (sidebarOnRight || winState.folded) && !winState.isFullScreen
                ? Metrics.cardGap
                : 0,
            paddingBottom: prefs.sidebar && !winState.isFullScreen ? Metrics.cardGap : 0,
          }}
        >
          {prefs.sidebar && !winState.isFullScreen && (
            <TopWindowBar
              winState={winState}
              shared={shared}
              onOpenOmnibox={openOmniboxForCurrent}
              onOpenSiteCard={() => setSiteCardOpen((o) => !o)}
            />
          )}

          <BookmarksBar winState={winState} shared={shared} />

          {/* Stage + SidePanel row */}
          <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: Metrics.cardGap }}>
            {/* Main Page Stage Card */}
            <div
              style={{
                flex: 1,
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
                position: 'relative',
                background: 'var(--ground)',
                borderRadius: prefs.sidebar && !winState.isFullScreen ? Metrics.cardRadius : 0,
                border:
                  prefs.sidebar && !winState.isFullScreen ? '1px solid var(--card-edge)' : 'none',
                overflow: 'hidden',
              }}
            >
              {/* Find on Page bar above live web view so highlights stay visible */}
              <FindBar winState={winState} />

              {/* Split View pane headers above live web views */}
              {activeSplit && activeSplit.tabs.length > 1 && (
                <div
                  className="no-drag"
                  style={{
                    height: 32,
                    padding: '0 8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    borderBottom: '1px solid var(--hairline)',
                    background: 'var(--ground)',
                    flexShrink: 0,
                  }}
                >
                  {activeSplit.tabs.map((tid, idx) => {
                    const paneTab = winState.tabs.find((t) => t.id === tid);
                    const focused = winState.activeTabId === tid;
                    const ratio = activeSplit.ratios[idx] ?? 1 / activeSplit.tabs.length;
                    return (
                      <div
                        key={tid}
                        onClick={() => window.evori.focusSplitPane(tid)}
                        style={{
                          flex: ratio,
                          minWidth: 0,
                          height: 24,
                          padding: '0 8px',
                          borderRadius: 7,
                          background: focused ? 'var(--wash)' : 'var(--hover)',
                          border: `1px solid ${focused ? 'var(--ink)' : 'transparent'}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                          cursor: 'pointer',
                          fontSize: 11.5,
                        }}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: focused ? 500 : 400 }}>
                          {paneTab ? paneTab.customTitle || paneTab.title || prettyHost(paneTab.url || '') || 'New Tab' : 'Pane'}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
                          {idx === 0 && (
                            <button
                              className="evori-door"
                              style={{ width: 20, height: 20, fontSize: 11 }}
                              title="Swap Panes"
                              onClick={(e) => {
                                e.stopPropagation();
                                window.evori.swapSplit(activeSplit.id);
                              }}
                            >
                              ⇄
                            </button>
                          )}
                          <button
                            className="evori-door"
                            style={{ width: 20, height: 20, fontSize: 11 }}
                            title="Separate Tab"
                            onClick={(e) => {
                              e.stopPropagation();
                              window.evori.separateSplit(tid);
                            }}
                          >
                            ⤢
                          </button>
                          <button
                            className="evori-door"
                            style={{ width: 20, height: 20, fontSize: 11 }}
                            title="Close Pane"
                            onClick={(e) => {
                              e.stopPropagation();
                              window.evori.closeTab(tid);
                            }}
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div ref={stageRef} style={{ flex: 1, minHeight: 0, position: 'relative' }}>
              {/* Draggable Split View Divider in the 8px gap between WebContentsViews */}
              {activeSplit && activeSplit.tabs.length === 2 && (
                <div
                  onMouseDown={(e) => {
                    e.preventDefault();
                    const stageEl = stageRef.current;
                    if (!stageEl) return;
                    const rect = stageEl.getBoundingClientRect();
                    const onMove = (ev: MouseEvent) => {
                      const ratio = Math.max(0.2, Math.min(0.8, (ev.clientX - rect.left) / rect.width));
                      window.evori.setSplitRatios(activeSplit.id, [ratio, 1 - ratio]);
                    };
                    const onUp = () => {
                      window.removeEventListener('mousemove', onMove);
                      window.removeEventListener('mouseup', onUp);
                    };
                    window.addEventListener('mousemove', onMove);
                    window.addEventListener('mouseup', onUp);
                  }}
                  title="Drag to resize split panes"
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: `calc(${(activeSplit.ratios[0] ?? 0.5) * 100}% - 4px)`,
                    width: 8,
                    cursor: 'col-resize',
                    background: 'var(--frame)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 20,
                  }}
                >
                  <div style={{ width: 3, height: 32, borderRadius: 999, background: 'var(--faint)' }} />
                </div>
              )}
              {/* New Tab Theme Backdrop */}
              {activeTab?.isBlank && (
                <div style={{ position: 'absolute', inset: 0, ...homeThemeStyle() }} />
              )}

              {/* Snapshot Cover when overlay hides live WebContentsView */}
              {overlayBlocking && activeTab?.coverDataUrl && !activeTab.isBlank && !activeTab.internalPage && (
                <img
                  src={activeTab.coverDataUrl}
                  alt=""
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    pointerEvents: 'none',
                  }}
                />
              )}

              {/* Internal Pages (evori://settings, history, bookmarks, downloads, passwords, etc.) */}
              {activeTab?.internalPage && <InternalPages winState={winState} shared={shared} />}

              {/* Blank New Tab Omnibox */}
              {activeTab?.isBlank && !omniboxOpen && (
                <Omnibox
                  winState={winState}
                  shared={shared}
                  overPage={false}
                  onDismiss={() => {}}
                />
              )}

              {/* Floating Ctrl+L Omnibox over loaded page */}
              {omniboxOpen && (
                <Omnibox
                  winState={winState}
                  shared={shared}
                  overPage={!activeTab?.isBlank}
                  initialText={omniboxInitial}
                  onDismiss={() => setOmniboxOpen(false)}
                />
              )}

              {/* Site Settings Card */}
              {siteCardOpen && (
                <SiteCard
                  winState={winState}
                  shared={shared}
                  onClose={() => setSiteCardOpen(false)}
                />
              )}

              {/* Hovered Link Status Bubble */}
              {prefs.showStatusLink && winState.hoveredLink && !overlayBlocking && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: 8,
                    left: 8,
                    zIndex: 35,
                    maxWidth: '60%',
                    padding: '3px 9px',
                    borderRadius: 7,
                    background: 'var(--ground)',
                    border: '1px solid var(--hairline)',
                    fontSize: 11,
                    color: 'var(--muted)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    pointerEvents: 'none',
                  }}
                >
                  {winState.hoveredLink}
                </div>
              )}

              {/* Autofill Account Picker Pill */}
              {autofillOffer && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: 16,
                    right: 16,
                    zIndex: 55,
                    background: 'var(--ground)',
                    border: '1px solid var(--hairline)',
                    borderRadius: 12,
                    boxShadow: 'var(--shadow-menu)',
                    padding: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    minWidth: 220,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--muted)' }}>
                    <span>Saved accounts for {autofillOffer.host}</span>
                    <button
                      style={{ border: 'none', background: 'transparent', color: 'var(--muted)', cursor: 'pointer' }}
                      onClick={() => setAutofillOffer(null)}
                    >
                      ✕
                    </button>
                  </div>
                  {autofillOffer.matches.map((m) => (
                    <button
                      key={m.id}
                      className="evori-pill-btn"
                      style={{ justifyContent: 'flex-start' }}
                      onClick={() => {
                        window.evori.fillCredentialInTab(autofillOffer.tabId, m.id);
                        setAutofillOffer(null);
                      }}
                    >
                      Fill {m.username}
                    </button>
                  ))}
                </div>
              )}
              </div>
            </div>

            {/* Side Panel */}
            <SidePanel
              winState={winState}
              shared={shared}
              onBoundsChange={(rect) => {
                sidePanelRectRef.current = rect;
                syncBounds();
              }}
            />
          </div>
        </div>
      </div>

      {/* Peek Overlay */}
      <PeekOverlay
        winState={winState}
        onBoundsChange={(rect) => {
          peekRectRef.current = rect;
          syncBounds();
        }}
      />

      {/* Tab Switcher (Ctrl+Tab) */}
      <TabSwitcher
        open={switcherOpen}
        selectedId={switcherSelectedId}
        winState={winState}
        shared={shared}
        onSelectId={setSwitcherSelectedId}
        onCommit={(id) => {
          window.evori.selectTab(id);
          setSwitcherOpen(false);
        }}
        onClose={() => setSwitcherOpen(false)}
      />

      {/* Modals & Popovers */}
      {newSpaceOpen && (
        <NewSpaceModal winState={winState} onClose={() => setNewSpaceOpen(false)} />
      )}
      {downloadsOpen && (
        <DownloadsPopover shared={shared} onClose={() => setDownloadsOpen(false)} />
      )}
      {ctxMenu && (
        <ContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          items={ctxMenu.items}
          onClose={() => setCtxMenu(null)}
        />
      )}
      {renamingTab && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setRenamingTab(null);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 95,
            background: 'rgba(0,0,0,0.28)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              width: 320,
              background: 'var(--ground)',
              border: '1px solid var(--hairline)',
              borderRadius: 14,
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 13.5, fontWeight: 600 }}>Rename Tab</div>
            <input
              autoFocus
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  window.evori.renameTab(renamingTab.id, renameDraft);
                  setRenamingTab(null);
                } else if (e.key === 'Escape') {
                  setRenamingTab(null);
                }
              }}
              style={{
                height: 32,
                padding: '0 10px',
                borderRadius: 8,
                border: '1px solid var(--hairline)',
                background: 'var(--hover)',
                color: 'var(--ink)',
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
              <button className="evori-pill-btn" onClick={() => setRenamingTab(null)}>
                Cancel
              </button>
              <button
                className="evori-pill-btn primary"
                onClick={() => {
                  window.evori.renameTab(renamingTab.id, renameDraft);
                  setRenamingTab(null);
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      <SavePasswordBanner
        offer={savePasswordOffer}
        onDismiss={() => setSavePasswordOffer(null)}
      />

      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 110,
            padding: '7px 14px',
            borderRadius: 999,
            background: 'var(--ink)',
            color: 'var(--ground)',
            fontSize: 12,
            fontWeight: 500,
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          {toast}
        </div>
      )}

      {/* First-run Welcome Flow */}
      {!prefs.welcomed && (
        <WelcomePanel
          shared={shared}
          onFinish={() => window.evori.updatePrefs({ welcomed: true })}
        />
      )}
    </div>
  );
};
