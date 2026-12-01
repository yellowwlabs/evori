# Contributing to Surf

Thanks for your interest in Surf. This guide covers how to report problems, propose changes, and get a pull request merged.

## Code of Conduct

Be respectful, assume good intent, and keep discussion about the work. Harassment, personal attacks, and discriminatory language are not tolerated in issues, pull requests, or any other project space. Surf follows the [Contributor Covenant 2.1](https://www.contributor-covenant.org/version/2/1/code_of_conduct/). Maintainers may edit or remove content and block participants who violate it.

## Ways to Contribute

- **Report bugs**: open an issue with your OS and version, Surf version (`VERSION`), steps to reproduce, expected vs. actual behavior, and screenshots or logs if relevant.
- **Suggest features**: open an issue describing the problem first, not just the solution. Large features should be discussed and agreed on before any code is written.
- **Fix issues**: comment on the issue to claim it so work isn't duplicated. Issues labelled `good first issue` are a good starting point.
- **Improve docs**: typo and clarity fixes are always welcome and can go straight to a pull request.

**Security vulnerabilities must not be reported in public issues.** Follow [`SECURITY.md`](./SECURITY.md) instead.

## Development Setup

Requires Node.js 20+ and npm. Windows 10/11 and macOS are supported for development.

```sh
git clone https://github.com/yellowwlabs/evori.git
cd evori/apps/desktop
npm install
npm run dev
```

See [`README.md`](./README.md#repository-layout) for the repository layout and [`docs/windows.md`](./docs/windows.md) for architecture details.

## Workflow

1. Fork the repository and create a branch from `main`:
   - `feat/<short-name>` for features
   - `fix/<short-name>` for bug fixes
   - `docs/<short-name>` for documentation
   - `chore/<short-name>` for tooling, dependencies, and refactors
2. Make focused changes. One pull request should address one concern.
3. Run the checks below.
4. Open a pull request against `main` and fill in what changed, why, and how you tested it. Link the issue it resolves (`Closes #123`).

## Commit Messages

Use [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <summary in imperative mood>

<optional body explaining what and why>
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`.
Scopes are optional, e.g. `shield`, `omnibox`, `vault`, `importer`, `macos`, `windows`.

Example: `fix(omnibox): keep cursor position when suggestions refresh`

Keep commits small and logical. Squash fixup commits before requesting review.

## Checks Before Opening a PR

Run inside `apps/desktop/`:

```sh
npm run typecheck
npm test
npm run build
node tests/e2e-smoke.mjs
```

All must pass. CI-breaking pull requests will not be reviewed until fixed.

## Code Guidelines

- **TypeScript everywhere.** No `any` without a clear reason; prefer types from `src/shared/types.ts`.
- **Readable over clever.** Names and structure should explain the code. Keep comments rare and short, and only for the non-obvious *why*. No commented-out code.
- **Small diffs.** Don't reformat or refactor unrelated code in the same pull request.
- **No new dependencies** without discussing them in the issue first. Prefer Node, Electron, and browser built-ins.
- **Tests.** Bug fixes need a test that fails without the fix. New logic in `src/shared/` or `src/main/` needs unit tests in `tests/`.
- **Cross-platform.** Gate OS-specific code on `process.platform` and keep both Windows and macOS working. Use `path` APIs, never hard-coded separators.
- **UI changes** should include before/after screenshots in the pull request, in both light and dark appearance.

## Security Requirements

Surf is a browser, so the following are non-negotiable and pull requests that weaken them will be rejected:

- `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true` on every renderer and web content view.
- Web content never gets access to Node.js or privileged IPC. New IPC channels must be allowlisted in the preload bridge and validate every argument in the main process.
- Private tabs never write to history, disk cookies, or the password vault.
- No telemetry, analytics, or network calls that the user did not initiate. Any new outbound request must be documented in [`PRIVACY.md`](./PRIVACY.md).
- Never commit secrets, API keys, or credentials. The repository is scanned with gitleaks.

## Review Process

- A maintainer will review your pull request. Expect feedback; address it with new commits rather than force-pushing during review.
- At least one maintainer approval is required to merge.
- Maintainers merge using squash-and-merge, so the pull request title should itself be a valid Conventional Commit.
- Inactive pull requests with unanswered review comments may be closed after 30 days. You can reopen them anytime.

## Licensing

Surf is released under the [MIT License](./LICENSE). By submitting a contribution, you agree that it is licensed under the same terms and that you have the right to submit it. Third-party code or assets must be MIT-compatible and recorded in [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).
