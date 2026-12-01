import { ipcRenderer } from 'electron';

// Minimal, strictly sandboxed preload injected into remote web pages.
// Never exposes Node.js or privileged browser controls to page scripts.

window.addEventListener('mouseover', (e) => {
  const target = (e.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (target && target.href) {
    ipcRenderer.send('web:link-hover', target.href);
  }
});

window.addEventListener('mouseout', (e) => {
  const target = (e.target as HTMLElement | null)?.closest?.('a[href]');
  if (target) {
    ipcRenderer.send('web:link-hover', '');
  }
});

// Intercept Shift/Modified clicks for Link Peek when configured
window.addEventListener(
  'click',
  (e) => {
    const target = (e.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!target || !target.href) return;
    if (!/^https?:/i.test(target.href)) return;
    if (e.shiftKey || e.altKey) {
      ipcRenderer.send('web:modified-link-click', {
        url: target.href,
        shiftKey: e.shiftKey,
        altKey: e.altKey,
        ctrlKey: e.ctrlKey,
      });
    }
  },
  true
);

// Relay Curtain element picker events triggered in the page
window.addEventListener('__evori_curtain_picked', (ev: Event) => {
  const detail = (ev as CustomEvent).detail;
  if (detail && typeof detail.selector === 'string') {
    ipcRenderer.send('web:curtain-picked', detail);
  }
});

window.addEventListener('__evori_curtain_cancel', () => {
  ipcRenderer.send('web:curtain-cancel');
});

// Detect password form submissions to offer Save Password
window.addEventListener(
  'submit',
  (e) => {
    const form = e.target as HTMLFormElement | null;
    if (!form) return;
    const passInput = form.querySelector('input[type="password"]') as HTMLInputElement | null;
    if (!passInput || !passInput.value) return;
    const userInput = form.querySelector(
      'input[type="email"], input[type="text"], input[name*="user" i], input[name*="email" i], input[name*="login" i]'
    ) as HTMLInputElement | null;
    const username = userInput?.value?.trim() || '';
    if (username && passInput.value) {
      ipcRenderer.send('web:form-login-submitted', {
        host: location.hostname,
        username,
        password: passInput.value,
      });
    }
  },
  true
);

// Detect focus on login fields to offer Autofill
window.addEventListener(
  'focusin',
  (e) => {
    const el = e.target as HTMLInputElement | null;
    if (!el || el.tagName !== 'INPUT') return;
    const type = (el.type || '').toLowerCase();
    const isLoginField =
      type === 'password' ||
      type === 'email' ||
      (type === 'text' &&
        /user|email|login|account/i.test(`${el.name} ${el.id} ${el.autocomplete}`));
    if (isLoginField && location.hostname) {
      ipcRenderer.send('web:login-field-focused', { host: location.hostname });
    }
  },
  true
);

// Forward Escape to dismiss overlays like Find or Peek when web view has focus
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    ipcRenderer.send('web:escape-pressed');
  }
});
