# Surf

Surf is a fast, minimal, Chromium-based desktop browser. It ships today on **Windows 10 and 11**, with **macOS** support in progress. The current app is built with **Electron**, **React**, and **TypeScript**; performance-critical parts will move to a **Rust** core over time.

## Highlights

- **Minimal chrome & adaptive themes**: Frameless window controls, vertical sidebar or compact horizontal tab bar, translucent glass panels, Light / Dark / System appearances and custom Workspace themes.
- **Spaces & isolated profiles**: Group tabs into Spaces backed by isolated Chromium storage partitions, or open ephemeral Private tabs.
- **Split View & Peek**: Dock two pages side by side and preview links in a Peek overlay.
- **Command palette & omnibox**: Unified URL bar, tracking-parameter removal (CleanLink), search suggestions, `>` commands, history/bookmark search and open-tab switching.
- **Reading & privacy tools**:
  - **Shield**: Network-level ad and tracker blocker with cosmetic filtering and per-site toggles.
  - **Curtain**: Element picker to hide page overlays.
  - **Reader Mode**: Clean typographic article view.
  - **Dusk**: Per-site dark page rendering.
- **Password vault & importer**: Credentials encrypted locally via the OS keystore (`safeStorage`); import history, bookmarks and passwords from Chrome, Edge, Brave, Vivaldi, Opera and Firefox.
- **Extensions, downloads, Small Windows & video PiP**: Load unpacked or `.crx` Chrome extensions, manage downloads, pop out compact windows and float videos.

## Repository Layout

```
surf/
├── apps/
│   └── desktop/            Electron app (Windows today, macOS next)
│       ├── build/          Build, dev runner, icon and installer scripts
│       ├── src/
│       │   ├── main/       Main process: tabs, sessions, Shield, vault, importer, IPC
│       │   ├── preload/    Context-isolated bridges for UI and web content
│       │   ├── renderer/   React browser UI and internal surf:// pages
│       │   └── shared/     Types, URL parsing, design tokens, filter rules
│       └── tests/          Vitest unit tests and Electron E2E smoke test
├── docs/
│   └── windows.md          Windows architecture, build and shortcut reference
├── CONTRIBUTING.md
├── PRIVACY.md
├── SECURITY.md
└── THIRD_PARTY_NOTICES.md
```

## Quick Start

Requires Node.js 20+ and npm.

```sh
cd apps/desktop
npm install
npm run dev
```

## Build & Test

```sh
cd apps/desktop
npm test
npm run build
node tests/e2e-smoke.mjs
```

### Windows package

```sh
npm run package:win
```

Artifacts land in `apps/desktop/release/` (`win-unpacked/Surf.exe`, NSIS installer, portable `.exe`). See [`docs/windows.md`](./docs/windows.md) for details.

### macOS

Not packaged yet. Windows-only code is gated on `process.platform` and the dev runner resolves the Electron binary per platform, so `npm run dev` is the starting point on macOS. Native packaging (`.app` / `.dmg`, signing, notarization, macOS menu bar and shortcuts) is the next milestone.

## Roadmap

1. **macOS**: native window chrome, `Cmd` shortcuts, Keychain-backed vault, Safari importer, signed `.dmg`.
2. **Rust core**: move engine-independent logic (Shield filter matching, URL/omnibox parsing, history and storage, importer) into Rust crates under `crates/`, exposed to the app through native bindings. The Electron shell in `apps/desktop` stays as the UI host during the migration.

## User Data

| Platform | Location |
|---|---|
| Windows | `%APPDATA%\Surf\` |
| macOS | `~/Library/Application Support/Surf/` |

## License

MIT © 2026 YellowLabs. Contributions welcome — see [`CONTRIBUTING.md`](./CONTRIBUTING.md). Full terms in [`LICENSE`](./LICENSE) and [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).
