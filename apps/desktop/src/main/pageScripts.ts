// Injected scripts for Reader Mode, Curtain (Hide Elements), and Dusk (Dark Pages)

export function buildReaderActivationScript(darkLook: 'light' | 'dark' | 'system'): string {
  const darkVars =
    'color-scheme:dark;--r-ground:#1c1c1c;--r-ink:#e0e0e0;--r-quiet:#8a8a8a;--r-aside:#a8a8a8;--r-rule:#333;--r-code:#2a2a2a;--r-picture:brightness(.92)';
  const sheet = [
    ':root{color-scheme:light;--r-ground:#fff;--r-ink:#171717;--r-quiet:#a3a3a3;--r-aside:#555;--r-rule:#e8e8e8;--r-code:#f5f5f5;--r-picture:none}',
    `@media (prefers-color-scheme:dark){:root:not([data-office-look=light]){${darkVars}}}`,
    `:root[data-office-look=dark]{${darkVars}}`,
    'html,body{background:var(--r-ground) !important;margin:0 !important;padding:0 !important}',
    '#office-reader{max-width:38em;margin:0 auto;padding:72px 24px 160px;font:400 18px/1.72 Georgia,"Times New Roman",serif;color:var(--r-ink)}',
    '#office-reader h1{font:600 30px/1.24 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;margin:0 0 8px;letter-spacing:-0.01em}',
    '#office-reader .office-from{font:400 12px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:var(--r-quiet);margin:0 0 40px;text-transform:uppercase;letter-spacing:.06em}',
    '#office-reader p{margin:0 0 1.35em}',
    '#office-reader img,#office-reader video,#office-reader iframe{max-width:100%;height:auto;border-radius:6px;margin:1.6em 0;display:block}',
    '#office-reader img{filter:var(--r-picture)}',
    '#office-reader iframe{width:100%;aspect-ratio:16/9;height:auto;border:0}',
    '#office-reader a{color:var(--r-ink);text-underline-offset:3px}',
    '#office-reader h2,#office-reader h3{font:600 20px/1.3 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;margin:2em 0 .6em}',
    '#office-reader h4,#office-reader h5,#office-reader h6{font:600 16px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;margin:1.8em 0 .5em}',
    '#office-reader pre,#office-reader code,#office-reader kbd{font-family:Consolas,ui-monospace,monospace;font-size:14px}',
    '#office-reader pre{background:var(--r-code);padding:14px;border-radius:8px;overflow:auto}',
    '#office-reader blockquote{margin:1.6em 0;padding-left:1.2em;border-left:2px solid var(--r-rule);color:var(--r-aside)}',
    '#office-reader ul,#office-reader ol{margin:0 0 1.35em;padding-left:1.4em}',
    '#office-reader ul{list-style:disc outside}#office-reader ol{list-style:decimal outside}',
    '#office-reader :not(pre)>code{background:var(--r-code);padding:.1em .35em;border-radius:4px}',
    '#office-reader li{margin:.3em 0}',
    '#office-reader hr{border:0;border-top:1px solid var(--r-rule);margin:2.4em 0}',
    '#office-reader table{border-collapse:collapse;font:400 15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}',
    '#office-reader th,#office-reader td{border-bottom:1px solid var(--r-rule);padding:8px 12px 8px 0;text-align:left;vertical-align:top}',
  ].join('');

  return `(function(){
    if (window.__evoriReaderOriginal) return true;
    var root = document.querySelector('article, [role="main"], main') || document.body;
    var candidates = Array.from(document.querySelectorAll('article, main, section, div'));
    var best = root;
    var bestScore = -1;
    for (var i = 0; i < candidates.length; i++) {
      var el = candidates[i];
      if (!el || el.offsetHeight < 120) continue;
      var text = (el.innerText || '').trim();
      if (text.length < 250) continue;
      var linkText = 0;
      var links = el.querySelectorAll('a');
      for (var j = 0; j < links.length; j++) linkText += (links[j].innerText || '').length;
      var linkDensity = linkText / Math.max(1, text.length);
      if (linkDensity > 0.45) continue;
      var pCount = el.querySelectorAll('p').length;
      var score = text.length * (1 - linkDensity) + pCount * 80;
      if (el.tagName === 'ARTICLE') score *= 1.35;
      if (score > bestScore) { bestScore = score; best = el; }
    }
    if (!best) return false;
    window.__evoriReaderOriginal = {
      html: document.body.innerHTML,
      bodyStyle: document.body.getAttribute('style'),
      docStyle: document.documentElement.getAttribute('style'),
      look: document.documentElement.getAttribute('data-office-look'),
    };
    var clone = best.cloneNode(true);
    var junk = clone.querySelectorAll('script, style, noscript, nav, footer, aside, form, button, [role="navigation"], [aria-hidden="true"]');
    for (var k = 0; k < junk.length; k++) junk[k].remove();
    var h1 = clone.querySelector('h1');
    var title = (h1 ? h1.textContent : document.title) || document.title || location.hostname;
    if (h1) h1.remove();
    var chosen = ${JSON.stringify(darkLook)};
    if (chosen === 'system') document.documentElement.removeAttribute('data-office-look');
    else document.documentElement.setAttribute('data-office-look', chosen);
    var theirs = document.querySelectorAll('style, link[rel~="stylesheet" i]');
    for (var m = 0; m < theirs.length; m++) {
      if ((theirs[m].id || '').indexOf('office-') !== 0) theirs[m].disabled = true;
    }
    var style = document.createElement('style');
    style.id = 'office-reader-sheet';
    style.textContent = ${JSON.stringify(sheet)};
    var wrap = document.createElement('div');
    wrap.id = 'office-reader';
    var top = document.createElement('h1');
    top.textContent = title.trim();
    var from = document.createElement('p');
    from.className = 'office-from';
    from.textContent = location.hostname.replace(/^www\\./, '');
    wrap.appendChild(top);
    wrap.appendChild(from);
    while (clone.firstChild) wrap.appendChild(clone.firstChild);
    document.body.innerHTML = '';
    (document.head || document.documentElement).appendChild(style);
    document.body.appendChild(wrap);
    window.scrollTo(0, 0);
    return true;
  })()`;
}

export function buildCurtainPickerScript(): string {
  return `(function(){
    if (window.__evoriCurtainCleanup) { window.__evoriCurtainCleanup(); return; }
    var box = document.createElement('div');
    box.id = 'office-curtain-box';
    box.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #171717;background:rgba(23,23,23,0.08);border-radius:6px;transition:all 60ms ease;display:none;';
    var tip = document.createElement('div');
    tip.id = 'office-curtain-tip';
    tip.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#171717;color:#fff;font:500 12.5px/1.3 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:8px 14px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,0.22);pointer-events:none;';
    tip.textContent = 'Click any element to hide it on this site · Esc to cancel';
    document.documentElement.appendChild(box);
    document.documentElement.appendChild(tip);
    var current = null;

    function cssEscape(s) {
      return window.CSS && CSS.escape ? CSS.escape(s) : s.replace(/[^a-zA-Z0-9_-]/g, '\\\\$&');
    }

    function buildSelector(el) {
      if (el.id && !/\\d{5,}/.test(el.id)) return '#' + cssEscape(el.id);
      var parts = [];
      var cur = el;
      for (var depth = 0; cur && cur !== document.body && cur !== document.documentElement && depth < 4; depth++) {
        var tag = cur.tagName.toLowerCase();
        if (cur.id && !/\\d{5,}/.test(cur.id)) {
          parts.unshift('#' + cssEscape(cur.id));
          break;
        }
        var cls = Array.from(cur.classList || []).filter(function(c){ return c && c.length < 36 && !/^(hover|active|focus|open|show)/.test(c); }).slice(0, 2);
        var seg = tag + (cls.length ? '.' + cls.map(cssEscape).join('.') : '');
        if (cur.parentElement) {
          var same = Array.from(cur.parentElement.children).filter(function(ch){ return ch.tagName === cur.tagName; });
          if (same.length > 1) seg += ':nth-of-type(' + (same.indexOf(cur) + 1) + ')';
        }
        parts.unshift(seg);
        cur = cur.parentElement;
      }
      return parts.join(' > ');
    }

    function describe(el) {
      var role = el.getAttribute('aria-label') || el.getAttribute('role') || '';
      var tag = el.tagName.toLowerCase();
      if (role) return role.slice(0, 48);
      if (el.id) return tag + '#' + el.id;
      var txt = (el.innerText || '').trim().replace(/\\s+/g, ' ');
      if (txt) return txt.slice(0, 40) + (txt.length > 40 ? '…' : '');
      return tag;
    }

    function onMove(e) {
      var el = document.elementFromPoint(e.clientX, e.clientY);
      if (!el || el === document.body || el === document.documentElement || el === box || el === tip) {
        box.style.display = 'none';
        current = null;
        return;
      }
      current = el;
      var r = el.getBoundingClientRect();
      box.style.display = 'block';
      box.style.left = r.left + 'px';
      box.style.top = r.top + 'px';
      box.style.width = r.width + 'px';
      box.style.height = r.height + 'px';
    }

    function onClick(e) {
      e.preventDefault();
      e.stopPropagation();
      if (!current) return;
      var sel = buildSelector(current);
      var lbl = describe(current);
      var r = current.getBoundingClientRect();
      var note = Math.round(r.width) + '×' + Math.round(r.height);
      cleanup();
      window.dispatchEvent(new CustomEvent('__evori_curtain_picked', { detail: { selector: sel, label: lbl, note: note } }));
    }

    function onKey(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        cleanup();
        window.dispatchEvent(new CustomEvent('__evori_curtain_cancel'));
      }
    }

    function cleanup() {
      document.removeEventListener('mousemove', onMove, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey, true);
      box.remove();
      tip.remove();
      delete window.__evoriCurtainCleanup;
    }

    window.__evoriCurtainCleanup = cleanup;
    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey, true);
  })()`;
}

export function buildDuskScript(apply: boolean): string {
  if (!apply) {
    return `(function(){
      var s = document.getElementById('office-dusk-sheet');
      if (s) s.remove();
    })()`;
  }
  const css = [
    'html{filter:invert(0.91) hue-rotate(180deg) !important;background:#121212 !important;}',
    'img,video,picture,canvas,svg image,[style*="background-image"]{filter:invert(1) hue-rotate(180deg) !important;}',
  ].join('');
  return `(function(){
    function parseRgb(c){
      var m = /rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/.exec(c || '');
      if (!m) return null;
      return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
    }
    var bg = parseRgb(getComputedStyle(document.body || document.documentElement).backgroundColor);
    if (!bg || bg.a === 0) bg = parseRgb(getComputedStyle(document.documentElement).backgroundColor);
    var lum = bg && bg.a > 0.2 ? (0.2126*bg.r + 0.7152*bg.g + 0.0722*bg.b)/255 : 1;
    if (lum < 0.35) return false;
    var s = document.getElementById('office-dusk-sheet');
    if (!s) {
      s = document.createElement('style');
      s.id = 'office-dusk-sheet';
      s.textContent = ${JSON.stringify(css)};
      (document.head || document.documentElement).appendChild(s);
    }
    return true;
  })()`;
}
