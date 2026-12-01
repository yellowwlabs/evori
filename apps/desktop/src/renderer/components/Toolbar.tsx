import React from 'react';
import { AppSharedSnapshot, BrowserStateSnapshot, TabRecord } from '../../shared/types';
import { UIIcons } from './Icons';
import { WindowsCaptionButtons } from './WindowControls';

export const AddressLine: React.FC<{
  tab?: TabRecord;
  onOpenOmnibox: () => void;
  onOpenSiteCard: () => void;
}> = ({ tab, onOpenOmnibox, onOpenSiteCard }) => {
  const address = tab?.url || '';
  const isWeb = Boolean(tab && !tab.isBlank && !tab.internalPage && /^https?:/i.test(address));

  return (
    <div
      className="no-drag"
      onClick={onOpenOmnibox}
      title="Type an address or a search (Ctrl+L)"
      style={{
        height: 28,
        borderRadius: 9,
        paddingLeft: 10,
        paddingRight: isWeb ? 4 : 10,
        background: 'var(--gf-hover)',
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        cursor: 'text',
        fontSize: 12,
      }}
    >
      {tab?.securityState === 'insecure' && (
        <span style={{ color: 'var(--unsafe)', flexShrink: 0, display: 'inline-flex' }}>
          <UIIcons.Info size={12} />
        </span>
      )}
      <span
        style={{
          flex: 1,
          color: address ? 'var(--muted)' : 'var(--faint)',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {address || 'Search or enter address'}
      </span>
      {isWeb && (
        <button
          className="evori-door"
          style={{ width: 22, height: 22 }}
          title="Site Settings"
          onClick={(e) => {
            e.stopPropagation();
            onOpenSiteCard();
          }}
        >
          <UIIcons.SlidersHorizontal size={11} />
        </button>
      )}
    </div>
  );
};

export const TopWindowBar: React.FC<{
  winState: BrowserStateSnapshot;
  shared: AppSharedSnapshot;
  onOpenOmnibox: () => void;
  onOpenSiteCard: () => void;
}> = ({ winState, shared, onOpenOmnibox, onOpenSiteCard }) => {
  const { prefs } = shared;
  const activeTab = winState.tabs.find((t) => t.id === winState.activeTabId);
  const showPageToolbar = prefs.alwaysShowAddress && prefs.addressPlace === 'page';

  return (
    <div
      className="drag-region"
      style={{
        height: showPageToolbar ? 38 : 30,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 8px 0 8px',
        gap: 8,
        flexShrink: 0,
      }}
    >
      <div className="no-drag" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        {winState.folded && (
          <button
            className="evori-door"
            title="Show Sidebar (Ctrl+S)"
            onClick={() => window.evori.toggleFold()}
          >
            <UIIcons.PanelLeft size={14} />
          </button>
        )}
        {winState.isLittle && (
          <button
            className="evori-pill-btn"
            style={{ height: 24, fontSize: 11 }}
            onClick={() => window.evori.keepLittleInBrowser()}
          >
            Open in Evori
          </button>
        )}
        {showPageToolbar && prefs.showNavigationButtons && (
          <>
            <button
              className="evori-door"
              disabled={!activeTab?.canGoBack}
              onClick={() => activeTab && window.evori.goBack(activeTab.id)}
            >
              <UIIcons.ArrowLeft size={14} />
            </button>
            <button
              className="evori-door"
              disabled={!activeTab?.canGoForward}
              onClick={() => activeTab && window.evori.goForward(activeTab.id)}
            >
              <UIIcons.ArrowRight size={14} />
            </button>
            <button
              className="evori-door"
              disabled={!activeTab || activeTab.isBlank}
              onClick={() => activeTab && window.evori.reloadTab(activeTab.id)}
            >
              <UIIcons.Reload size={13} />
            </button>
          </>
        )}
      </div>

      {showPageToolbar ? (
        <div style={{ flex: 1, maxWidth: 560, margin: '0 auto' }}>
          <AddressLine
            tab={activeTab}
            onOpenOmnibox={onOpenOmnibox}
            onOpenSiteCard={onOpenSiteCard}
          />
        </div>
      ) : (
        <div style={{ flex: 1 }} />
      )}

      <div className="no-drag" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        {activeTab && !activeTab.isBlank && !activeTab.internalPage && (
          <button
            className="evori-door"
            title="Site Settings"
            onClick={onOpenSiteCard}
          >
            <UIIcons.SlidersHorizontal size={12} />
          </button>
        )}
        {prefs.sitesInPanel && (
          <button
            className={`evori-door ${winState.sidePanel.shown ? 'active' : ''}`}
            title="Toggle Side Panel"
            onClick={() =>
              winState.sidePanel.shown
                ? window.evori.closeSidePanel()
                : window.evori.openSidePanel({
                    kind: 'site',
                    url: 'https://claude.ai/new',
                    title: 'Claude',
                  })
            }
          >
            <UIIcons.Columns2 size={13} />
          </button>
        )}
        <WindowsCaptionButtons isMaximized={winState.isMaximized} />
      </div>
    </div>
  );
};

export const BookmarksBar: React.FC<{
  winState: BrowserStateSnapshot;
  shared: AppSharedSnapshot;
}> = ({ winState, shared }) => {
  const nodes = shared.bookmarks[winState.profileId] || [];
  if (!shared.prefs.showBookmarksBar || shared.prefs.bookmarksInSidebar) return null;

  return (
    <div
      className="no-drag"
      style={{
        height: 28,
        padding: '0 10px',
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        overflowX: 'auto',
        scrollbarWidth: 'none',
        flexShrink: 0,
      }}
    >
      {nodes.slice(0, 20).map((b) => (
        <button
          key={b.id}
          onClick={() => {
            if (b.url && winState.activeTabId) {
              void window.evori.navigateTab(winState.activeTabId, b.url);
            } else if (!b.url) {
              window.evori.executeCommand('bookmarks.show');
            }
          }}
          title={b.url || b.title}
          style={{
            height: 22,
            padding: '0 8px',
            borderRadius: 6,
            border: 'none',
            background: 'transparent',
            color: 'var(--muted)',
            fontSize: 11.5,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            cursor: 'pointer',
            flexShrink: 0,
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--gf-hover)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          {b.url ? <UIIcons.Globe size={11} /> : <UIIcons.Folder size={11} />}
          <span style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {b.title}
          </span>
        </button>
      ))}
      {nodes.length === 0 && (
        <span style={{ fontSize: 11, color: 'var(--faint)', paddingLeft: 4 }}>
          Press Ctrl+Shift+B on any page to bookmark it
        </span>
      )}
    </div>
  );
};
