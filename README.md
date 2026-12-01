# Surf — Windows Browser

Surf is a fast, minimal, Chromium-based desktop browser for **Windows 10 and Windows 11**, built with **Electron**, **React**, and **TypeScript**.

## Highlights

- **Minimal Chrome & Adaptive Themes**: Frameless Windows caption controls, vertical sidebar or compact horizontal tab bar, translucent glass panels, and Light / Dark / System appearances plus custom Workspace themes.
- **Workspaces (Spaces) & Isolated Profiles**: Group tabs inside Spaces with dedicated isolated Chromium storage partitions (`session.fromPartition`) or ephemeral Private tabs.
- **Split View & Peek**: Dock two pages side-by-side (`Ctrl+\`) and preview links in a modal Peek overlay (`Shift+Click` or `Ctrl+Click` when configured).
- **Command Palette & Omnibox (`Ctrl+L` / `Ctrl+K`)**: Unified URL bar, clean tracking parameter removal (`CleanLink`), live search engine suggestions, command actions (`>`), history/bookmark search, and open-tab switching.
- **Built-in Reading & Privacy Tools**:
  - **Shield**: Network-level ad & tracker blocker with cosmetic filtering and per-site toggles.
  - **Curtain**: Interactive element picker to hide annoying page overlays.
  - **Reader Mode (`Ctrl+Alt+R`)**: Clean typographic article view.
  - **Dusk**: Per-site dark page rendering.
- **DPAPI Password Vault & Browser Importer**: Encrypts saved credentials locally using Windows DPAPI (`safeStorage`) and imports history, bookmarks, and passwords from Chrome, Edge, Brave, Vivaldi, Opera, and Firefox.
- **Extensions, Downloads, Small Windows & Video PiP**: Load unpacked or `.crx` Chrome extensions, manage downloads, pop out compact Small Windows, and watch Floating Picture-in-Picture video.

## Quick Start (Windows 10 / 11)

All browser source, build scripts, tests, and packaging live in [`windows/`](./windows). See [`WINDOWS.md`](./WINDOWS.md) for the full architecture and build reference.

```powershell
cd windows
npm install

# Start development mode (esbuild watch + TypeScript + Electron)
npm run dev
```

## Build & Package Windows Installer

```powershell
cd windows

# Typecheck, run tests, and compile production bundle
npm run typecheck
npm test
npm run build

# Package unpacked Windows executable & NSIS installer (Surf-Setup-1.0.0-x64.exe)
npm run pack:win
```

Output artifacts are created under `windows/release/`:
- `windows/release/win-unpacked/Surf.exe`
- `windows/release/Surf-Setup-1.0.0-x64.exe`

## User Data Directory

Surf stores persistent profiles, settings, history, bookmarks, downloads, extensions, and encrypted vault data in:
- `%APPDATA%\Surf\`

## License

MIT License — see [`LICENSE`](./LICENSE) and [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).
