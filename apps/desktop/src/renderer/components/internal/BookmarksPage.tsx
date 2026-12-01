import React, { useState } from 'react';
import { AppSharedSnapshot, BookmarkNode, BrowserStateSnapshot } from '../../../shared/types';
import { prettyHost } from '../../../shared/address';
import { UIIcons } from '../Icons';

export const BookmarksPage: React.FC<{
  winState: BrowserStateSnapshot;
  shared: AppSharedSnapshot;
}> = ({ winState, shared }) => {
  const [query, setQuery] = useState('');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [folderName, setFolderName] = useState('');
  const nodes = shared.bookmarks[winState.profileId] || [];

  const renderNode = (node: BookmarkNode, depth = 0): React.ReactNode => {
    const q = query.trim().toLowerCase();
    if (q && node.url && !`${node.title} ${node.url}`.toLowerCase().includes(q)) {
      return null;
    }

    return (
      <div key={node.id}>
        <div
          onClick={() => {
            if (node.url && winState.activeTabId) {
              void window.evori.navigateTab(winState.activeTabId, node.url);
            }
          }}
          style={{
            padding: '9px 14px',
            paddingLeft: 14 + depth * 20,
            borderBottom: '1px solid var(--hairline)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            cursor: node.url ? 'pointer' : 'default',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--hover)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            {node.url ? <UIIcons.Globe size={14} color="var(--muted)" /> : <UIIcons.Folder size={14} color="var(--muted)" />}
            <span style={{ fontSize: 13, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {node.title}
            </span>
            {node.url && (
              <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>{prettyHost(node.url)}</span>
            )}
          </div>
          <button
            className="evori-door"
            title="Delete Bookmark"
            onClick={(e) => {
              e.stopPropagation();
              window.evori.deleteBookmark(node.id);
            }}
          >
            <UIIcons.Close size={12} />
          </button>
        </div>
        {node.children?.map((c) => renderNode(c, depth + 1))}
      </div>
    );
  };

  return (
    <div style={{ height: '100%', overflowY: 'auto', padding: '32px 36px', background: 'var(--ground)' }}>
      <div style={{ maxWidth: 680, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h1 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Bookmarks</h1>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="evori-pill-btn" onClick={() => void window.evori.importFile()}>
              Import HTML…
            </button>
            <button className="evori-pill-btn" onClick={() => void window.evori.exportBookmarks()}>
              Export HTML…
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            style={{ flex: 1, height: 32, padding: '0 10px', borderRadius: 8, border: '1px solid var(--hairline)', background: 'var(--hover)', color: 'var(--ink)', fontSize: 12.5 }}
          />
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            style={{ flex: 2, height: 32, padding: '0 10px', borderRadius: 8, border: '1px solid var(--hairline)', background: 'var(--hover)', color: 'var(--ink)', fontSize: 12.5 }}
          />
          <button
            className="evori-pill-btn primary"
            onClick={() => {
              if (!url.trim()) return;
              window.evori.addBookmark({
                title: title.trim() || url.trim(),
                url: url.trim().includes('://') ? url.trim() : `https://${url.trim()}`,
              });
              setTitle('');
              setUrl('');
            }}
          >
            Add Bookmark
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search bookmarks"
            style={{ flex: 2, height: 32, padding: '0 10px', borderRadius: 8, border: '1px solid var(--hairline)', background: 'var(--hover)', color: 'var(--ink)', fontSize: 12.5 }}
          />
          <input
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            placeholder="New folder name"
            style={{ flex: 1, height: 32, padding: '0 10px', borderRadius: 8, border: '1px solid var(--hairline)', background: 'var(--hover)', color: 'var(--ink)', fontSize: 12.5 }}
          />
          <button
            className="evori-pill-btn"
            onClick={() => {
              if (!folderName.trim()) return;
              window.evori.addBookmark({ title: folderName.trim(), children: [] });
              setFolderName('');
            }}
          >
            Add Folder
          </button>
        </div>

        <div style={{ border: '1px solid var(--hairline)', borderRadius: 12, overflow: 'hidden' }}>
          {nodes.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: 'var(--muted)' }}>
              No bookmarks yet. Press Ctrl+Shift+B on any page to save one.
            </div>
          ) : (
            nodes.map((n) => renderNode(n, 0))
          )}
        </div>
      </div>
    </div>
  );
};
