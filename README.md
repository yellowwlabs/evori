# Evori

Evori is a small, fast, quiet web browser. Each platform gets a native app on top of the system web engine, so there is no bundled Chromium and the apps stay lightweight.

| Platform | Stack | Engine |
|---|---|---|
| macOS | Swift, AppKit | WebKit |
| iOS | Swift, SwiftUI | WebKit |
| Windows | Rust, tao + wry | WebView2 |
| Linux | Rust, tao + wry (same app as Windows) | WebKitGTK |
| Android | Java, framework only (no AndroidX) | Android System WebView |

## Repository Layout

```
evori/
├── apps/
│   ├── macos/              macOS app (SwiftPM)
│   └── windows/            Windows and Linux app (Cargo)
├── mobile/
│   ├── ios/                iOS app (XcodeGen project.yml)
│   └── android/            Android app (Gradle)
├── packages/
│   └── EvoriKit/           Shared Swift code for macOS and iOS
├── Cargo.toml              Rust workspace
└── Makefile                One entry point for every app
```

## Getting Started

| App | Requires | Run |
|---|---|---|
| macOS | Xcode 16+ | `make macos` |
| iOS | Xcode 26+, [XcodeGen](https://github.com/yonaskolb/XcodeGen) | `make ios` |
| Windows / Linux | Rust stable (Linux also needs WebKitGTK) | `make windows` |
| Android | JDK 17, Android SDK 36, a device or emulator | `make android` |

Run `make` to list every target. `make setup` installs dependencies, `make test` runs every test suite and `make build` builds every app. The iOS Xcode project is generated from `mobile/ios/project.yml` and is not committed.

## Roadmap

1. Tabs, history and bookmarks on every platform.
2. Address bar and navigation controls in the Windows app.
3. Shared Rust core for engine-independent logic (filter matching, URL parsing, storage), exposed to the Swift apps through native bindings.

## License

MIT — see [`LICENSE`](./LICENSE) and [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).
