import { dialog } from 'electron';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { BookmarkNode, HistoryEntry } from '../shared/types';
import { vault } from './vault';

export interface DetectedBrowserSource {
  id: string;
  name: string;
  kind: 'chromium' | 'firefox';
  rootPath: string;
  profiles: { name: string; path: string; hasBookmarks: boolean; hasHistory: boolean; hasPasswords: boolean }[];
}

export interface ImportResult {
  bookmarksCount: number;
  historyCount: number;
  passwordsCount: number;
  notes: string[];
}

function getChromiumBrowserDefinitions(): { id: string; name: string; rootPath: string }[] {
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  return [
    { id: 'chrome', name: 'Google Chrome', rootPath: path.join(localAppData, 'Google', 'Chrome', 'User Data') },
    { id: 'edge', name: 'Microsoft Edge', rootPath: path.join(localAppData, 'Microsoft', 'Edge', 'User Data') },
    { id: 'brave', name: 'Brave', rootPath: path.join(localAppData, 'BraveSoftware', 'Brave-Browser', 'User Data') },
    { id: 'vivaldi', name: 'Vivaldi', rootPath: path.join(localAppData, 'Vivaldi', 'User Data') },
    { id: 'opera', name: 'Opera', rootPath: path.join(appData, 'Opera Software', 'Opera Stable') },
  ];
}

export function detectInstalledBrowsers(): DetectedBrowserSource[] {
  const sources: DetectedBrowserSource[] = [];

  for (const def of getChromiumBrowserDefinitions()) {
    if (!fs.existsSync(def.rootPath)) continue;
    const candidates: { name: string; dir: string }[] = [];
    if (fs.existsSync(path.join(def.rootPath, 'Bookmarks')) || fs.existsSync(path.join(def.rootPath, 'History'))) {
      candidates.push({ name: 'Default', dir: def.rootPath });
    } else {
      try {
        for (const entry of fs.readdirSync(def.rootPath, { withFileTypes: true })) {
          if (!entry.isDirectory()) continue;
          if (entry.name === 'Default' || entry.name.startsWith('Profile ')) {
            candidates.push({ name: entry.name, dir: path.join(def.rootPath, entry.name) });
          }
        }
      } catch {
        // ignore
      }
    }

    const profiles = candidates
      .map((c) => ({
        name: c.name,
        path: c.dir,
        hasBookmarks: fs.existsSync(path.join(c.dir, 'Bookmarks')),
        hasHistory: fs.existsSync(path.join(c.dir, 'History')),
        hasPasswords: fs.existsSync(path.join(c.dir, 'Login Data')),
      }))
      .filter((p) => p.hasBookmarks || p.hasHistory || p.hasPasswords);

    if (profiles.length > 0) {
      sources.push({
        id: def.id,
        name: def.name,
        kind: 'chromium',
        rootPath: def.rootPath,
        profiles,
      });
    }
  }

  // Firefox
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  const ffRoot = path.join(appData, 'Mozilla', 'Firefox', 'Profiles');
  if (fs.existsSync(ffRoot)) {
    try {
      const profiles = fs
        .readdirSync(ffRoot, { withFileTypes: true })
        .filter((e) => e.isDirectory())
        .map((e) => {
          const dir = path.join(ffRoot, e.name);
          const hasPlaces = fs.existsSync(path.join(dir, 'places.sqlite'));
          return {
            name: e.name,
            path: dir,
            hasBookmarks: hasPlaces,
            hasHistory: hasPlaces,
            hasPasswords: false,
          };
        })
        .filter((p) => p.hasBookmarks || p.hasHistory);
      if (profiles.length > 0) {
        sources.push({
          id: 'firefox',
          name: 'Mozilla Firefox',
          kind: 'firefox',
          rootPath: ffRoot,
          profiles,
        });
      }
    } catch {
      // ignore
    }
  }

  return sources;
}

function convertChromiumBookmarkNode(raw: any): BookmarkNode | null {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.type === 'url' && typeof raw.url === 'string') {
    return {
      id: crypto.randomUUID(),
      title: String(raw.name || raw.url),
      url: raw.url,
      createdAt: Date.now(),
    };
  }
  if (raw.type === 'folder' && Array.isArray(raw.children)) {
    const children = raw.children.map(convertChromiumBookmarkNode).filter(Boolean) as BookmarkNode[];
    return {
      id: crypto.randomUUID(),
      title: String(raw.name || 'Folder'),
      children,
    };
  }
  return null;
}

async function openSqliteCopy(dbPath: string): Promise<any | null> {
  if (!fs.existsSync(dbPath)) return null;
  const tmpCopy = path.join(os.tmpdir(), `evori-import-${crypto.randomUUID()}.sqlite`);
  try {
    fs.copyFileSync(dbPath, tmpCopy);
    const initSqlJs = require('sql.js');
    const SQL = await initSqlJs({
      locateFile: (file: string) =>
        path.join(path.dirname(require.resolve('sql.js')), file),
    });
    const buffer = fs.readFileSync(tmpCopy);
    return new SQL.Database(buffer);
  } catch {
    return null;
  } finally {
    try {
      if (fs.existsSync(tmpCopy)) fs.unlinkSync(tmpCopy);
    } catch {
      // ignore
    }
  }
}

function dpapiUnprotectWindows(encryptedBytes: Buffer): Buffer | null {
  if (process.platform !== 'win32') return null;
  try {
    const b64 = encryptedBytes.toString('base64');
    const script = `Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String('${b64}'); $u=[System.Security.Cryptography.ProtectedData]::Unprotect($b,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser); [Convert]::ToBase64String($u)`;
    const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
      encoding: 'utf8',
      timeout: 5000,
    }).trim();
    return Buffer.from(out, 'base64');
  } catch {
    return null;
  }
}

function getChromiumMasterKey(userDataRoot: string): Buffer | null {
  try {
    const localStatePath = path.join(userDataRoot, 'Local State');
    if (!fs.existsSync(localStatePath)) return null;
    const state = JSON.parse(fs.readFileSync(localStatePath, 'utf8'));
    const b64Key = state?.os_crypt?.encrypted_key;
    if (!b64Key) return null;
    const raw = Buffer.from(b64Key, 'base64');
    if (raw.subarray(0, 5).toString('ascii') !== 'DPAPI') return null;
    return dpapiUnprotectWindows(raw.subarray(5));
  } catch {
    return null;
  }
}

function decryptChromiumPassword(blob: Uint8Array, masterKey: Buffer | null): string {
  const buf = Buffer.from(blob);
  const prefix = buf.subarray(0, 3).toString('ascii');
  if ((prefix === 'v10' || prefix === 'v11') && masterKey && buf.length > 31) {
    try {
      const iv = buf.subarray(3, 15);
      const ciphertext = buf.subarray(15, buf.length - 16);
      const tag = buf.subarray(buf.length - 16);
      const decipher = crypto.createDecipheriv('aes-256-gcm', masterKey, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    } catch {
      return '';
    }
  }
  // Legacy DPAPI
  const plain = dpapiUnprotectWindows(buf);
  return plain ? plain.toString('utf8') : '';
}

export async function runBrowserImport(opts: {
  sourceId: string;
  profilePath: string;
  rootPath: string;
  kind: 'chromium' | 'firefox';
  wantsBookmarks: boolean;
  wantsHistory: boolean;
  wantsPasswords: boolean;
  profileId: string;
  mergeBookmarks: (nodes: BookmarkNode[]) => number;
  mergeHistory: (entries: HistoryEntry[]) => number;
}): Promise<ImportResult> {
  const result: ImportResult = {
    bookmarksCount: 0,
    historyCount: 0,
    passwordsCount: 0,
    notes: [],
  };

  if (opts.kind === 'chromium') {
    if (opts.wantsBookmarks) {
      const bmPath = path.join(opts.profilePath, 'Bookmarks');
      if (fs.existsSync(bmPath)) {
        try {
          const data = JSON.parse(fs.readFileSync(bmPath, 'utf8'));
          const roots = data.roots || {};
          const imported: BookmarkNode[] = [];
          for (const key of ['bookmark_bar', 'other', 'synced']) {
            const node = roots[key];
            if (node && Array.isArray(node.children)) {
              for (const child of node.children) {
                const converted = convertChromiumBookmarkNode(child);
                if (converted) imported.push(converted);
              }
            }
          }
          result.bookmarksCount = opts.mergeBookmarks(imported);
        } catch {
          result.notes.push('Could not read Chromium bookmarks file.');
        }
      }
    }

    if (opts.wantsHistory) {
      const db = await openSqliteCopy(path.join(opts.profilePath, 'History'));
      if (db) {
        try {
          const rows = db.exec(
            'SELECT url, title, visit_count, last_visit_time FROM urls WHERE hidden = 0 ORDER BY last_visit_time DESC LIMIT 3000'
          );
          if (rows[0]?.values) {
            const entries: HistoryEntry[] = [];
            for (const [url, title, count, webkitMicros] of rows[0].values) {
              if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) continue;
              // WebKit epoch starts 1601-01-01
              const unixMs =
                typeof webkitMicros === 'number' && webkitMicros > 0
                  ? Math.floor(webkitMicros / 1000 - 11644473600000)
                  : Date.now();
              entries.push({
                id: crypto.randomUUID(),
                url,
                title: String(title || url),
                visitCount: Number(count || 1),
                lastVisited: unixMs > 0 ? unixMs : Date.now(),
                profileId: opts.profileId,
              });
            }
            result.historyCount = opts.mergeHistory(entries);
          }
        } catch {
          result.notes.push('Could not read Chromium history database.');
        } finally {
          db.close();
        }
      }
    }

    if (opts.wantsPasswords) {
      const db = await openSqliteCopy(path.join(opts.profilePath, 'Login Data'));
      const masterKey = getChromiumMasterKey(opts.rootPath);
      if (db) {
        try {
          const rows = db.exec(
            'SELECT origin_url, username_value, password_value FROM logins WHERE blacklisted_by_user = 0'
          );
          if (rows[0]?.values) {
            for (const [originUrl, username, passBlob] of rows[0].values) {
              if (typeof originUrl !== 'string' || !username || !passBlob) continue;
              let host = '';
              try {
                host = new URL(originUrl).hostname;
              } catch {
                continue;
              }
              if (!host) continue;
              const plain = decryptChromiumPassword(passBlob as Uint8Array, masterKey);
              if (!plain) continue;
              vault.saveCredential(host, String(username), plain);
              result.passwordsCount++;
            }
          }
        } catch {
          result.notes.push('Some passwords could not be decrypted.');
        } finally {
          db.close();
        }
      }
    }
  } else if (opts.kind === 'firefox') {
    const db = await openSqliteCopy(path.join(opts.profilePath, 'places.sqlite'));
    if (db) {
      try {
        if (opts.wantsBookmarks) {
          const rows = db.exec(
            'SELECT b.title, p.url FROM moz_bookmarks b JOIN moz_places p ON b.fk = p.id WHERE b.type = 1'
          );
          if (rows[0]?.values) {
            const nodes: BookmarkNode[] = [];
            for (const [title, url] of rows[0].values) {
              if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
                nodes.push({
                  id: crypto.randomUUID(),
                  title: String(title || url),
                  url,
                  createdAt: Date.now(),
                });
              }
            }
            result.bookmarksCount = opts.mergeBookmarks(nodes);
          }
        }
        if (opts.wantsHistory) {
          const rows = db.exec(
            'SELECT url, title, visit_count, last_visit_date FROM moz_places WHERE visit_count > 0 ORDER BY last_visit_date DESC LIMIT 3000'
          );
          if (rows[0]?.values) {
            const entries: HistoryEntry[] = [];
            for (const [url, title, count, lastUs] of rows[0].values) {
              if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) continue;
              entries.push({
                id: crypto.randomUUID(),
                url,
                title: String(title || url),
                visitCount: Number(count || 1),
                lastVisited:
                  typeof lastUs === 'number' && lastUs > 0 ? Math.floor(lastUs / 1000) : Date.now(),
                profileId: opts.profileId,
              });
            }
            result.historyCount = opts.mergeHistory(entries);
          }
        }
      } catch {
        result.notes.push('Could not read Firefox places database.');
      } finally {
        db.close();
      }
    }
  }

  return result;
}

export function parseBookmarksHtml(html: string): BookmarkNode[] {
  const nodes: BookmarkNode[] = [];
  const regex = /<A\s+[^>]*HREF="([^"]+)"[^>]*>([^<]*)<\/A>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    const url = match[1];
    const title = match[2].trim() || url;
    if (/^https?:\/\//i.test(url)) {
      nodes.push({ id: crypto.randomUUID(), title, url, createdAt: Date.now() });
    }
  }
  return nodes;
}

export function exportBookmarksHtml(nodes: BookmarkNode[]): string {
  const renderNodes = (list: BookmarkNode[], indent: string): string => {
    let out = '';
    for (const n of list) {
      const esc = (s: string) =>
        s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
      if (n.url) {
        out += `${indent}<DT><A HREF="${esc(n.url)}">${esc(n.title)}</A>\n`;
      } else {
        out += `${indent}<DT><H3>${esc(n.title)}</H3>\n${indent}<DL><p>\n`;
        out += renderNodes(n.children || [], indent + '    ');
        out += `${indent}</DL><p>\n`;
      }
    }
    return out;
  };
  return `<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<!-- This is an automatically generated file.\n     It will be read and overwritten.\n     DO NOT EDIT! -->\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n<DL><p>\n${renderNodes(
    nodes,
    '    '
  )}</DL><p>\n`;
}

export async function importFromHtmlOrCsvFile(opts: {
  mergeBookmarks: (nodes: BookmarkNode[]) => number;
}): Promise<ImportResult> {
  const res = await dialog.showOpenDialog({
    title: 'Import Bookmarks HTML or Passwords CSV',
    filters: [
      { name: 'Bookmarks / Passwords', extensions: ['html', 'htm', 'csv'] },
    ],
    properties: ['openFile'],
  });
  const out: ImportResult = { bookmarksCount: 0, historyCount: 0, passwordsCount: 0, notes: [] };
  if (res.canceled || res.filePaths.length === 0) return out;
  const file = res.filePaths[0];
  const content = fs.readFileSync(file, 'utf8');
  if (file.toLowerCase().endsWith('.csv')) {
    const lines = content.split(/\r?\n/).slice(1);
    for (const line of lines) {
      if (!line.trim()) continue;
      const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      // Chrome CSV format: name,url,username,password
      if (cols.length >= 4) {
        try {
          const host = new URL(cols[1]).hostname;
          if (host && cols[2] && cols[3]) {
            vault.saveCredential(host, cols[2], cols[3]);
            out.passwordsCount++;
          }
        } catch {
          // ignore invalid row
        }
      }
    }
  } else {
    const nodes = parseBookmarksHtml(content);
    out.bookmarksCount = opts.mergeBookmarks(nodes);
  }
  return out;
}
