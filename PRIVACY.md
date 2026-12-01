# Privacy Policy for Evori Browser

**Effective Date:** December 1, 2026  
**Applies to:** Evori Desktop Browser for Windows 10 and Windows 11 (`com.evori.app`)  
**Repository:** https://github.com/yellowwlabs/evori  

This Privacy Policy explains what information **Evori** accesses, stores locally, transmits over the network, and shares with third parties, based directly on Evori's actual application behavior.

---

## 1. Summary

- **No Evori telemetry or analytics:** Evori does not contain analytics SDKs, usage tracking, or automated crash-reporting services, and does not operate a developer-hosted cloud or sync server.
- **Local-first storage:** Browsing history, search history, bookmarks, downloads metadata, site permissions, preferences, open session tabs, and encrypted passwords are stored locally on your Windows device under `%APPDATA%\Evori\`.
- **Direct third-party connections you initiate:** Because Evori is a web browser, websites you visit, search engines you query, optional live search suggestions (disabled by default), and extensions you install communicate directly with those respective third-party services.

---

## 2. Information Evori Accesses and Stores Locally

Unless you are browsing in a **Private Tab**, Evori stores browser data locally on your device inside `%APPDATA%\Evori\`:

| Data Category | What Is Stored | Local Storage Location |
|---|---|---|
| **Browsing History** | Visited HTTP/HTTPS page URLs, page titles, favicons, visit counts, timestamps, and profile ID (capped at 5,000 entries) | `%APPDATA%\Evori\history.json` |
| **Search History** | Search queries typed in the address bar or via site-search shortcuts, selected search engine name, resolved URL, timestamp, and profile ID (capped at 2,000 entries) | `%APPDATA%\Evori\search-history.json` |
| **Bookmarks & Preferences** | Saved bookmark trees, UI preferences, Spaces, Profiles, tab archive (up to 500 idle tabs), Curtain hidden-element selectors, Dusk dark-mode site overrides, Shield paused hosts, custom filter lists, and optional custom New Tab background image | `%APPDATA%\Evori\bookmarks*.json`, `preferences.json`, `spaces.json`, `profiles.json`, `session.json`, `archive.json`, `curtain.json`, `dusk-sites.json`, `shield-paused.json`, `custom-filters.json`, `Theme\` |
| **Saved Passwords (Vault)** | Website host, username/email, encrypted password, and last-used timestamp when you choose to save sign-in credentials | `%APPDATA%\Evori\vault.json` |
| **Cookies & Website Storage** | Cookies, localStorage, IndexedDB, and Chromium HTTP cache managed per Profile or Space storage partition | `%APPDATA%\Evori\Partitions\` |
| **Downloads** | Downloaded filenames, source URLs (omitted for Private Tabs), local save paths, byte progress, status, and timestamps (capped at 100 entries) | `%APPDATA%\Evori\downloads.json` and your selected Windows downloads folder |
| **Site Permissions** | Your Allow/Block decisions for website permission requests (such as notifications, camera, microphone, or location) | `%APPDATA%\Evori\permissions.json` |
| **Installed Extensions** | Extension metadata and unpacked extension files stored locally | `%APPDATA%\Evori\extensions.json` and `%APPDATA%\Evori\Extensions\` |

### Private Tabs
Tabs opened in **Private Mode** use temporary, non-persistent in-memory Chromium sessions. Private Tabs do **not** record browsing history or search history, do **not** save tab state to `session.json`, do **not** store download source URLs in `downloads.json`, do **not** trigger "Save Password" prompts or live search suggestions, and block notification permissions. Cookies and site cache from a Private Tab exist only in memory while that tab remains open.

### Credential Encryption
Passwords saved in `vault.json` are encrypted locally using the **Windows Data Protection API (DPAPI)** via Electron's `safeStorage` API (with a local AES-256-GCM fallback only if `safeStorage` is unavailable in the environment). Passwords are read only on-device when you view/copy them in `evori://passwords` or trigger autofill on a matching login form.

### Local Backup Files
When Evori writes JSON data files (`history.json`, `search-history.json`, `bookmarks.json`, `preferences.json`, etc.), it writes a local `.bak` copy immediately prior to replacing the file to prevent corruption. Clearing browsing history immediately removes deleted entries from `history.json` and `search-history.json`, while the corresponding `.bak` file retains the prior state until overwritten by the next save or manually removed from `%APPDATA%\Evori\`.

---

## 3. Telemetry, Diagnostics, and Crash Reports

Evori **does not collect or transmit telemetry, usage analytics, advertising identifiers, or crash reports** to Evori's developers or any analytics provider. Evori does not integrate Electron `crashReporter`, auto-update telemetry, or third-party tracking SDKs.

---

## 4. Network Connections & Third-Party Data Transmission

Evori transmits data over the internet only in response to user actions or enabled features:

1. **Websites You Visit:** When you load a webpage, Evori's Chromium engine connects directly to that website and any embedded third-party resources (subject to Shield ad/tracker blocking when enabled). Websites may receive your IP address, standard HTTP/HTTPS request headers, user-agent string, and cookies stored for that site's partition.
2. **Search Engines:** When you enter a non-URL query in the address bar, Evori navigates directly to your selected search provider (`Google` by default, or `DuckDuckGo`, `Bing`, `Ecosia`, `Startpage`, `Kagi`, `Brave Search`, `Qwant`, or a custom template URL you configure). Built-in Side Panel shortcuts (`Claude`, `ChatGPT`, `Gemini`, `Perplexity`) connect only if you open them.
3. **Optional Live Search Suggestions (Off by Default):** If you explicitly enable **Suggestions from your search engine** under **Settings → Browsing**, Evori sends partial search text over HTTPS to your chosen search engine's suggestion endpoint while you type (never in Private Tabs, never for URLs, file paths, `@` tokens, or queries longer than 80 characters).
4. **Chrome Web Store Extension Downloads:** If you explicitly install an extension by Chrome Web Store URL or extension ID in **Settings → Extensions**, Evori fetches the `.crx` package from Google's extension endpoint (`clients2.google.com`), which sends the requested extension ID and Chromium version string to Google. Installed extensions operate according to their own manifests and privacy policies.

---

## 5. Browser Data Importer & Device Access

- **Local Browser Import (User-Initiated Only):** If you choose to import data under **Settings → General** or during setup, Evori reads local profile files on your Windows machine from installed browsers (**Google Chrome**, **Microsoft Edge**, **Brave**, **Vivaldi**, **Opera**, or **Mozilla Firefox**), including bookmarks, history databases, and Chromium DPAPI-encrypted login databases, or user-selected `.html`/`.csv` files. Imported items are stored exclusively on your device in Evori's local storage and are never transmitted externally.
- **Clipboard:** Evori reads or writes the Windows clipboard only when you invoke explicit copy/paste actions (such as *Copy Clean Link*, *Paste & Go*, or copying credentials/links).
- **Windows Integration:** When requested, Evori registers local `http`, `https`, and `evori` protocol handlers and opens Windows Default Apps settings (`ms-settings:defaultapps`). Approved website notifications are displayed through Windows desktop notifications.

---

## 6. Your Controls, Data Retention, and Deletion

Evori retains locally stored data on your device until you delete it:

- **Clear Browsing & Search History:** Open **Settings → Privacy → Browsing History** (or `evori://history`) to delete visited URLs and search history for the **last hour**, **last 24 hours**, **last 7 days**, or **all time**, with confirmation before permanent removal. Deleting browsing history does **not** delete your bookmarks, saved passwords, cookies, site permissions, or downloads.
- **Clear Site Cookies & Storage:** Click the site info icon in the address bar or open the Site Card and select **Clear cookies & data** for the current host.
- **Manage or Delete Passwords:** Open `evori://passwords` to reveal, remove, or manage saved credentials.
- **Manage Site Permissions & Blocking:** Manage per-site Allow/Block rules in the Site Card, disable website notifications in **Settings → Privacy**, or toggle Shield ad/tracker blocking (`Copy Clean Link` strips tracking parameters such as `utm_*`, `fbclid`, `gclid`).
- **Complete Local Removal:** Uninstalling Evori removes the application binaries; deleting `%APPDATA%\Evori\` removes all remaining local profiles, partitions, caches, and `.bak` files from your device.

---

## 7. Children's Privacy

Evori is a general-purpose web browser and does not knowingly collect personal information from children or transmit personal information to Evori developers. Parents and guardians can supervise or restrict browser usage at the Windows account level.

---

## 8. Changes to This Policy & Contact

Updates to this Privacy Policy will be published in this repository alongside new releases of Evori.

For privacy questions or security reports, please open an issue or security advisory on GitHub at **https://github.com/yellowwlabs/evori** (or replace this line with your publisher support email address prior to Microsoft Partner Center submission).
