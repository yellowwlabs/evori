import React, { useEffect } from 'react';

export interface ContextMenuItem {
  label?: string;
  shortcut?: string;
  separator?: boolean;
  disabled?: boolean;
  danger?: boolean;
  onClick?: () => void;
}

export const ContextMenu: React.FC<{
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
}> = ({ x, y, items, onClose }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const clampedX = Math.min(x, window.innerWidth - 220);
  const clampedY = Math.min(y, window.innerHeight - items.length * 30 - 24);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: Math.max(8, clampedX),
          top: Math.max(8, clampedY),
          minWidth: 205,
          background: 'var(--ground)',
          border: '1px solid var(--hairline)',
          borderRadius: 11,
          boxShadow: 'var(--shadow-menu)',
          padding: 5,
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
        }}
      >
        {items.map((item, idx) =>
          item.separator ? (
            <div
              key={`sep-${idx}`}
              style={{ height: 1, background: 'var(--hairline)', margin: '4px 6px' }}
            />
          ) : (
            <button
              key={item.label || idx}
              disabled={item.disabled}
              onClick={() => {
                item.onClick?.();
                onClose();
              }}
              style={{
                height: 28,
                padding: '0 10px',
                borderRadius: 7,
                border: 'none',
                background: 'transparent',
                color: item.danger ? '#e5484d' : 'var(--ink)',
                opacity: item.disabled ? 0.38 : 1,
                fontSize: 12.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
                cursor: item.disabled ? 'default' : 'pointer',
                textAlign: 'left',
              }}
              onMouseEnter={(e) => {
                if (!item.disabled) e.currentTarget.style.background = 'var(--wash)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
              }}
            >
              <span>{item.label}</span>
              {item.shortcut && (
                <span style={{ fontSize: 11, color: 'var(--muted)' }}>{item.shortcut}</span>
              )}
            </button>
          )
        )}
      </div>
    </div>
  );
};
