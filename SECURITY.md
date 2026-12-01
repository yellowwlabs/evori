# Security Policy

## Browser Security Architecture

Evori separates trusted browser UI from untrusted web content on Windows 10 and Windows 11:

- **Process Isolation**: Web pages load inside sandboxed Chromium `WebContentsView` instances with `nodeIntegration: false`, `contextIsolation: true`, and `sandbox: true`.
- **IPC Validation**: Only strict allowlisted channels are exposed via `contextBridge` in [`apps/desktop/src/preload/`](./apps/desktop/src/preload), with URL scheme and origin validation in the main process (`ipcHandlers.ts` and `browserManager.ts`).
- **Profile & Session Isolation**: Workspaces use dedicated Chromium sessions (`session.fromPartition`), and Private mode uses non-persistent in-memory partitions.
- **Local Credential Vault**: Passwords and sensitive autofill records are encrypted at rest using Windows DPAPI via Electron's `safeStorage` API (`apps/desktop/src/main/vault.ts`). No remote sync servers receive plaintext credentials.
- **Persistent Data**: User data is stored locally under `%APPDATA%\Evori\`.

## Supported Versions

Only the current Windows release of **Evori** built from `apps/desktop/` receives security fixes.

## Reporting a Vulnerability

If you discover a security issue (for example: sandbox bypass, privileged IPC exposure to web content, XSS in internal `evori://` pages, or credential storage weakness), please open a private security advisory on the repository rather than posting exploit details publicly.

Please include:
- A clear description of the vulnerability and impact
- Minimal steps to reproduce in Evori on Windows 10/11
- Any relevant stack traces or proof-of-concept details
