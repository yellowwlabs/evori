# Contributing to Evori

Thanks for taking an interest in contributing to **Evori**, a Windows 10/11 desktop browser built on Electron, Chromium (`WebContentsView`), React, and TypeScript.

## Prerequisites

- Windows 10 or Windows 11 (x64)
- Node.js 20+ and npm

## Repository Layout

- [`apps/desktop/src/main/`](./apps/desktop/src/main): Electron main process, `WebContentsView` lifecycle (`browserManager.ts`), persistence (`store.ts`, `vault.ts`), Shield blocker, importer, extensions loader, and IPC handlers.
- [`apps/desktop/src/preload/`](./apps/desktop/src/preload): Context-isolated preload bridges (`chromePreload.ts`, `webPreload.ts`).
- [`apps/desktop/src/renderer/`](./apps/desktop/src/renderer): React + TypeScript browser UI, internal pages (`evori://settings`, `evori://history`, `evori://bookmarks`, `evori://downloads`, `evori://passwords`), and CSS design tokens.
- [`apps/desktop/src/shared/`](./apps/desktop/src/shared): Shared TypeScript types, URL/omnibox parsing, design metrics, Shield filter rules, and settings search index.
- [`apps/desktop/build/`](./apps/desktop/build): Build, icon generation, dev runner, and NSIS installer scripts.
- [`apps/desktop/tests/`](./apps/desktop/tests): Unit tests (Vitest) and headless Electron E2E smoke tests.

## Development Workflow

```powershell
cd apps/desktop
npm install
npm run dev
```

## Verification Checklist Before Opening a PR

Run all checks inside `apps/desktop/`:

```powershell
npm run typecheck
npm run build
npm test
node tests/e2e-smoke.mjs
```

Ensure all features remain tested cleanly on Windows 10/11 with `contextIsolation: true` and `nodeIntegration: false` preserved on every renderer and web content view.
