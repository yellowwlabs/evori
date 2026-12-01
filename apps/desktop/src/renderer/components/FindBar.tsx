import React, { useEffect, useRef, useState } from 'react';
import { BrowserStateSnapshot } from '../../shared/types';
import { UIIcons } from './Icons';

export const FindBar: React.FC<{
  winState: BrowserStateSnapshot;
}> = ({ winState }) => {
  const { findState } = winState;
  const [needle, setNeedle] = useState(findState.needle);
  const [menuOpen, setMenuOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (findState.open) {
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 10);
    }
  }, [findState.open]);

  if (!findState.open) return null;

  const matches = findState.result?.matches ?? 0;
  const active = findState.result?.activeMatchOrdinal ?? 0;
  const missed = Boolean(needle.trim() && findState.result && matches === 0);
  const status = needle.trim() && findState.result ? `${active} of ${matches}` : '';

  const runSearch = (val: string, forward = true, findNext = false) => {
    setNeedle(val);
    window.evori.findInPage(val, {
      forward,
      findNext,
      matchCase: findState.matchCase,
      wholeWords: findState.wholeWords,
    });
  };

  return (
    <div
      className="no-drag"
      style={{
        height: 46,
        padding: '6px 14px 4px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        background: 'var(--ground)',
        borderBottom: '1px solid var(--hairline)',
        flexShrink: 0,
      }}
    >
      <div
        style={{
          height: 34,
          padding: '0 8px 0 14px',
          borderRadius: 999,
          background: 'var(--ground)',
          border: `1px solid ${missed ? 'rgba(220,38,38,0.45)' : 'var(--hairline)'}`,
          boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          position: 'relative',
        }}
      >
      <input
        ref={inputRef}
        value={needle}
        onChange={(e) => runSearch(e.target.value, true, false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            window.evori.stopFindInPage();
          } else if (e.key === 'Enter') {
            e.preventDefault();
            runSearch(needle, !e.shiftKey, true);
          }
        }}
        placeholder="Find on page"
        style={{
          width: 150,
          border: 'none',
          outline: 'none',
          background: 'transparent',
          color: 'var(--ink)',
          fontSize: 12.5,
        }}
      />
      {status && (
        <span
          style={{
            fontSize: 10.5,
            fontWeight: 500,
            color: missed ? 'rgba(220,38,38,0.85)' : 'var(--muted)',
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'nowrap',
          }}
        >
          {status}
        </span>
      )}
      <button
        className="evori-door"
        style={{ width: 24, height: 24 }}
        title="Previous Match (Shift+Enter)"
        onClick={() => runSearch(needle, false, true)}
      >
        <UIIcons.ChevronUp size={13} />
      </button>
      <button
        className="evori-door"
        style={{ width: 24, height: 24 }}
        title="Next Match (Enter)"
        onClick={() => runSearch(needle, true, true)}
      >
        <UIIcons.ChevronDown size={13} />
      </button>
      <div style={{ position: 'relative' }}>
        <button
          className="evori-door"
          style={{
            width: 24,
            height: 24,
            color: findState.matchCase || findState.wholeWords ? 'var(--ink)' : 'var(--muted)',
          }}
          title="Search Options"
          onClick={() => setMenuOpen((o) => !o)}
        >
          <UIIcons.More size={13} />
        </button>
        {menuOpen && (
          <div
            style={{
              position: 'absolute',
              top: 32,
              right: 0,
              width: 160,
              background: 'var(--ground)',
              border: '1px solid var(--hairline)',
              borderRadius: 10,
              boxShadow: 'var(--shadow-menu)',
              padding: 4,
              zIndex: 60,
            }}
          >
            <button
              onClick={() => {
                window.evori.findInPage(needle, { matchCase: !findState.matchCase });
                setMenuOpen(false);
              }}
              style={{
                width: '100%',
                height: 28,
                border: 'none',
                background: 'transparent',
                color: 'var(--ink)',
                borderRadius: 6,
                padding: '0 8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                fontSize: 12,
              }}
            >
              <span>Match case</span>
              <span>{findState.matchCase ? '✓' : ''}</span>
            </button>
            <button
              onClick={() => {
                window.evori.findInPage(needle, { wholeWords: !findState.wholeWords });
                setMenuOpen(false);
              }}
              style={{
                width: '100%',
                height: 28,
                border: 'none',
                background: 'transparent',
                color: 'var(--ink)',
                borderRadius: 6,
                padding: '0 8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                fontSize: 12,
              }}
            >
              <span>Whole words</span>
              <span>{findState.wholeWords ? '✓' : ''}</span>
            </button>
          </div>
        )}
      </div>
      <button
        className="evori-door"
        style={{ width: 24, height: 24 }}
        title="Close Find (Esc)"
        onClick={() => window.evori.stopFindInPage()}
      >
        <UIIcons.Close size={12} />
      </button>
      </div>
    </div>
  );
};
