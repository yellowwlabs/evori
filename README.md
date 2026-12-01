# Evori

Evori is a fast, minimal, Chromium-based desktop browser. It ships today on **Windows 10 and 11**, with **macOS** support in progress. The current app is built with **Electron**, **React**, and **TypeScript**; performance-critical parts will move to a **Rust** core over time.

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
evori/
├── apps/
│   ├── macos/              Native macOS app (Swift, AppKit + WebKit)
│   ├── windows/            Native Windows app (Rust, tao + wry/WebView2); also builds on Linux
│   └── desktop/            Current Electron app (Windows today)
├── mobile/
│   └── ios/                Native iOS app (Swift, SwiftUI + WebKit); Android later
├── packages/
│   └── EvoriKit/           Shared Swift code for macOS and iOS (omnibox, URL parsing)
├── docs/
│   └── windows.md          Windows architecture, build and shortcut reference
├── Cargo.toml              Rust workspace
├── Makefile                One entry point for every app
├── CONTRIBUTING.md
├── PRIVACY.md
├── SECURITY.md
└── THIRD_PARTY_NOTICES.md
```

## Native Apps

| App | Requires | Run |
|---|---|---|
| macOS | Xcode 16+ | `make macos` |
| Windows / Linux | Rust stable (Linux also needs WebKitGTK) | `make windows` |
| iOS | Xcode 26+, [XcodeGen](https://github.com/yonaskolb/XcodeGen) | `make ios` |

`make test` runs the Swift, Rust and Electron test suites. The iOS Xcode project is generated from `mobile/ios/project.yml` and is not committed.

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

Artifacts land in `apps/desktop/release/` (`win-unpacked/Evori.exe`, NSIS installer, portable `.exe`). See [`docs/windows.md`](./docs/windows.md) for details.

### macOS

Not packaged yet. Windows-only code is gated on `process.platform` and the dev runner resolves the Electron binary per platform, so `npm run dev` is the starting point on macOS. Native packaging (`.app` / `.dmg`, signing, notarization, macOS menu bar and shortcuts) is the next milestone.

## Roadmap

1. **macOS**: native window chrome, `Cmd` shortcuts, Keychain-backed vault, Safari importer, signed `.dmg`.
2. **Rust core**: move engine-independent logic (Shield filter matching, URL/omnibox parsing, history and storage, importer) into Rust crates under `crates/`, exposed to the app through native bindings. The Electron shell in `apps/desktop` stays as the UI host during the migration.

## User Data

| Platform | Location |
|---|---|
| Windows | `%APPDATA%\Evori\` |
| macOS | `~/Library/Application Support/Evori/` |

## License

MIT — see [`LICENSE`](./LICENSE) and [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).
