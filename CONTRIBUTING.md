# Contributing to Evori

Thanks for taking an interest in contributing to **Evori**, a lightweight browser with native apps for macOS, iOS, Windows and Linux.

## Prerequisites

- macOS and iOS: Xcode 26+ and [XcodeGen](https://github.com/yonaskolb/XcodeGen)
- Windows and Linux: Rust stable; Linux also needs WebKitGTK development packages

Run `make setup` to install the remaining tooling and dependencies.

## Repository Layout

- [`apps/macos/`](./apps/macos): macOS app in Swift (AppKit + WKWebView).
- [`apps/windows/`](./apps/windows): Windows and Linux app in Rust (tao + wry).
- [`mobile/ios/`](./mobile/ios): iOS app in SwiftUI, generated into an Xcode project from `project.yml`.
- [`packages/EvoriKit/`](./packages/EvoriKit): Shared Swift code used by the macOS and iOS apps.

## Development Workflow

```sh
make            # list targets
make macos      # run the macOS app
make ios        # run the iOS app in Simulator
make windows    # run the Windows/Linux app
```

## Verification Checklist Before Opening a PR

```sh
make test
make build
```

Shared logic for Apple platforms belongs in `EvoriKit` with tests, not duplicated across the macOS and iOS apps.
