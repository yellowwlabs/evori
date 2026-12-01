# Contributing to Surf

Thanks for taking an interest in contributing to **Surf**, a Windows 10/11 desktop browser built on Electron, Chromium (`WebContentsView`), React, and TypeScript.

## Prerequisites

- Windows 10 or Windows 11 (x64)
- Node.js 20+ and npm

## Repository Layout

- [`windows/src/main/`](./windows/src/main): Electron main process, `WebContentsView` lifecycle (`browserManager.ts`), persistence (`store.ts`, `vault.ts`), Shield blocker, importer, extensions loader, and IPC handlers.
- [`windows/src/preload/`](./windows/src/preload): Context-isolated preload bridges (`chromePreload.ts`, `webPreload.ts`).
- [`windows/src/renderer/`](./windows/src/renderer): React + TypeScript browser UI, internal pages (`surf://settings`, `surf://history`, `surf://bookmarks`, `surf://downloads`, `surf://passwords`), and CSS design tokens.
- [`windows/src/shared/`](./windows/src/shared): Shared TypeScript types, URL/omnibox parsing, design metrics, Shield filter rules, and settings search index.
- [`windows/build/`](./windows/build): Build, icon generation, dev runner, and NSIS installer scripts.
- [`windows/tests/`](./windows/tests): Unit tests (Vitest) and headless Electron E2E smoke tests.

## Development Workflow

```powershell
cd windows
npm install
npm run dev
```

## Verification Checklist Before Opening a PR

Run all checks inside `windows/`:

```powershell
npm run typecheck
npm run build
npm test
node tests/e2e-smoke.mjs
```

Ensure all features remain tested cleanly on Windows 10/11 with `contextIsolation: true` and `nodeIntegration: false` preserved on every renderer and web content view.
