# Evori — Windows 10 & Windows 11 Browser

**Evori** is a desktop browser for **Windows 10 and Windows 11** built with **Electron (Chromium + `WebContentsView`)**, **React**, and **TypeScript**, featuring a quiet page-first interface, vertical sidebar and top tab strip modes, Spaces, Profiles, Split View, built-in Shield ad/tracker blocker, Curtain element hider, Reading Mode, Dusk dark pages, Floating Video PiP, DPAPI-encrypted Passwords Vault, and Chrome Extension support.

---

## Architecture Overview

| Component | Windows Implementation (`apps/desktop/`) |
|---|---|
| Window & Chrome UI | React + CSS custom properties (`Palette`, `Greys`, `Metrics`, frameless Windows caption controls) |
| Web Engine & Isolation | Chromium `WebContentsView` with per-Profile / per-Space `session.fromPartition` |
| Shield Blocker | `session.webRequest.onBeforeRequest` network blocker + cosmetic & Adblock custom rules |
| Curtain Element Hider | Pre-paint CSS injection + interactive element picker (`Ctrl+Shift+H`) |
| Reader Mode | Prose-vs-links extraction & clean serif `#office-reader` typography (`Ctrl+Shift+R`) |
| Dusk Dark Pages | Luminance-checked dark page styling (`Ctrl+Shift+D`) |
| Floating Video PiP | Always-on-top frameless floating video window (`Ctrl+Shift+P`) |
| Split View | Side-by-side `WebContentsView` panes with draggable divider & pane controls (`Ctrl+Alt+N`) |
| Peek & Small Windows | Floating Peek link preview (`Shift+Click`) & compact Small Window mode |
| Password Vault | Windows DPAPI encryption via Electron `safeStorage` (`vault.json`) |
| Data Importer | Native importer for Chrome, Microsoft Edge, Brave, Vivaldi, Opera, Firefox, HTML/CSV |
| Extensions | Chromium `session.extensions.loadExtension` + pure-Node CRX3 Web Store unpacker |
| User Data Directory | `%APPDATA%\Evori\` (`preferences.json`, `session.json`, `history.json`, `bookmarks.json`, etc.) |

### Security Model
- **Strict isolation**: Browser UI renderer runs with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, communicating over a validated `chromePreload.ts` bridge.
- **Untrusted web tabs**: Remote websites run in isolated Chromium partitions with a minimal `webPreload.ts` that never exposes Node.js or privileged browser APIs.
- **Private Tabs (`Ctrl+Shift+N`)**: Use ephemeral non-persistent in-memory sessions (`evori-private-*`) and never write to history, disk cookies, or password vault.

---

## Development & Build

### Prerequisites
- Windows 10 or Windows 11 (x64)
- Node.js 20+ and npm

### Install Dependencies
```powershell
cd apps/desktop
npm install
node node_modules/esbuild/install.js
node node_modules/electron/install.js
```

### Run in Development
```powershell
cd apps/desktop
npm run dev
```

### Production Build & Run
```powershell
cd apps/desktop
npm run build
npm start
```

### Run Automated Tests
```powershell
cd apps/desktop
npm test
node tests/e2e-smoke.mjs
```

### Package Windows Installer & Portable Executable
```powershell
cd apps/desktop
npm run build:icon
npm run package:win
```

Outputs are generated in `apps/desktop/release/`:
- `Evori-Setup-1.0.0-x64.exe` (NSIS Windows Installer with Start Menu & Desktop shortcuts and `http`/`https`/`evori` protocol registration)
- `Evori-1.0.0-x64.exe` (Portable standalone executable)
- `win-unpacked/Evori.exe` (Unpacked executable directory)

---

## Key Windows Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+L` | Focus address bar / floating Omnibox |
| `Ctrl+K` | Quick tab search |
| `Ctrl+T` / `Ctrl+Shift+N` | New tab / New private tab |
| `Ctrl+W` / `Ctrl+Shift+T` | Close tab / Reopen closed tab |
| `Ctrl+Tab` / `Ctrl+Shift+Tab` | Visual MRU tab switcher |
| `Ctrl+1`–`Ctrl+9` | Jump to tab (or space when configured) |
| `Ctrl+Shift+S` | Toggle tabs in Sidebar vs Top Strip |
| `Ctrl+S` | Fold / unfold sidebar |
| `Ctrl+Alt+N` | Split current page side-by-side |
| `Alt+Left` / `Alt+Right` | Back / Forward |
| `Ctrl+R` / `F5` / `Ctrl+Alt+R` | Reload / Reload from origin |
| `Ctrl+Shift+R` | Toggle Reading Mode |
| `Ctrl+Shift+H` | Hide Element on Page (Curtain) |
| `Ctrl+Shift+P` | Float Video (Picture-in-Picture) |
| `Ctrl+Shift+D` | Toggle Dusk dark mode for current site |
| `Ctrl+F` | Find on Page |
| `Ctrl+Shift+C` | Copy clean link (strips tracking parameters) |
| `Ctrl+Shift+B` / `Ctrl+Shift+O` | Bookmark page / Open Bookmarks |
| `Ctrl+H` / `Ctrl+Shift+J` | Open History / Open Downloads |
| `Ctrl+Alt+L` / `Ctrl+,` | Open Passwords / Open Settings |
| `F11` / `F12` | Fullscreen / Developer Tools |
