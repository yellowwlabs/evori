import React, { useState } from 'react';
import { AppSharedSnapshot, BrowserStateSnapshot } from '../../shared/types';
import { SPACE_COLORS, SPACE_ICONS } from '../../shared/design';
import { SpaceIconGlyph, UIIcons } from './Icons';

export const NewSpaceModal: React.FC<{
  winState: BrowserStateSnapshot;
  onClose: () => void;
}> = ({ winState, onClose }) => {
  const [name, setName] = useState('');
  const [colorIndex, setColorIndex] = useState(1);
  const [icon, setIcon] = useState('briefcase');
  const [sharesSignIns, setSharesSignIns] = useState(false);

  const submit = async () => {
    await window.evori.createSpace({
      name: name.trim() || 'Work',
      colorIndex,
      icon,
      sharesSignIns,
      profileId: winState.profileId,
    });
    onClose();
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 90,
        background: 'rgba(0,0,0,0.32)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          width: 380,
          background: 'var(--ground)',
          border: '1px solid var(--hairline)',
          borderRadius: 16,
          boxShadow: 'var(--shadow-menu)',
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div style={{ fontSize: 15, fontWeight: 600 }}>New Space</div>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void submit();
            if (e.key === 'Escape') onClose();
          }}
          placeholder="Space name (e.g. Work, Reading)"
          style={{
            height: 36,
            padding: '0 12px',
            borderRadius: 9,
            border: '1px solid var(--hairline)',
            background: 'var(--hover)',
            color: 'var(--ink)',
            fontSize: 13,
            outline: 'none',
          }}
        />
        <div>
          <div style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 6 }}>Colour</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {SPACE_COLORS.map((c, idx) => (
              <button
                key={c.name}
                onClick={() => setColorIndex(idx)}
                title={c.name}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  border: colorIndex === idx ? '2px solid var(--ink)' : '1px solid var(--hairline)',
                  background: c.hex,
                  cursor: 'pointer',
                }}
              />
            ))}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 6 }}>Icon</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {SPACE_ICONS.slice(0, 12).map((ic) => (
              <button
                key={ic.id}
                onClick={() => setIcon(ic.id)}
                title={ic.label}
                className="evori-door"
                style={{
                  width: 28,
                  height: 28,
                  background: icon === ic.id ? 'var(--wash)' : 'transparent',
                  color: icon === ic.id ? 'var(--ink)' : 'var(--muted)',
                }}
              >
                <SpaceIconGlyph name={ic.id} size={14} />
              </button>
            ))}
          </div>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5 }}>
          <span>Separate cookies & sign-ins</span>
          <button
            className={`evori-switch ${!sharesSignIns ? 'on' : ''}`}
            onClick={() => setSharesSignIns((s) => !s)}
          >
            <span className="evori-switch-knob" />
          </button>
        </label>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
          <button className="evori-pill-btn" onClick={onClose}>
            Cancel
          </button>
          <button className="evori-pill-btn primary" onClick={() => void submit()}>
            Create Space
          </button>
        </div>
      </div>
    </div>
  );
};

export const DownloadsPopover: React.FC<{
  shared: AppSharedSnapshot;
  onClose: () => void;
}> = ({ shared, onClose }) => (
  <div
    onClick={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
    style={{
      position: 'fixed',
      inset: 0,
      zIndex: 80,
      display: 'flex',
      alignItems: 'flex-end',
      justifyContent: 'flex-start',
      padding: '16px 16px 52px 16px',
    }}
  >
    <div
      style={{
        width: 340,
        maxHeight: 420,
        background: 'var(--ground)',
        border: '1px solid var(--hairline)',
        borderRadius: 14,
        boxShadow: 'var(--shadow-menu)',
        padding: 12,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>Downloads</span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            className="evori-pill-btn"
            style={{ height: 24, fontSize: 11 }}
            onClick={() => {
              window.evori.executeCommand('history.downloads');
              onClose();
            }}
          >
            Open Tab
          </button>
          <button className="evori-door" style={{ width: 24, height: 24 }} onClick={onClose}>
            <UIIcons.Close size={12} />
          </button>
        </div>
      </div>
      <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {shared.downloads.length === 0 ? (
          <div style={{ padding: 20, textAlign: 'center', color: 'var(--muted)', fontSize: 12 }}>
            No downloads yet
          </div>
        ) : (
          shared.downloads.slice(0, 12).map((d) => (
            <div
              key={d.id}
              style={{
                padding: 8,
                borderRadius: 9,
                background: 'var(--hover)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {d.filename}
                </div>
                <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                  {d.state} · {Math.round(d.receivedBytes / 1024)} KB
                </div>
              </div>
              {d.state === 'completed' && (
                <button
                  className="evori-pill-btn"
                  style={{ height: 22, fontSize: 11 }}
                  onClick={() => window.evori.revealDownload(d.id)}
                >
                  Show
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  </div>
);

export const SavePasswordBanner: React.FC<{
  offer: { host: string; username: string; password: string } | null;
  onDismiss: () => void;
}> = ({ offer, onDismiss }) => {
  if (!offer) return null;
  return (
    <div
      style={{
        position: 'fixed',
        top: 44,
        right: 20,
        zIndex: 95,
        width: 310,
        background: 'var(--ground)',
        border: '1px solid var(--hairline)',
        borderRadius: 14,
        boxShadow: 'var(--shadow-menu)',
        padding: 14,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      <div style={{ fontSize: 13, fontWeight: 600 }}>Save password for {offer.host}?</div>
      <div style={{ fontSize: 12, color: 'var(--muted)' }}>Account: {offer.username}</div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
        <button className="evori-pill-btn" onClick={onDismiss}>
          Not now
        </button>
        <button
          className="evori-pill-btn primary"
          onClick={async () => {
            await window.evori.saveCredential(offer.host, offer.username, offer.password);
            onDismiss();
          }}
        >
          Save
        </button>
      </div>
    </div>
  );
};
