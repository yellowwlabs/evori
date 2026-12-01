import { app, BrowserWindow, dialog, Session } from 'electron';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { InstalledExtension } from '../shared/types';
import { store } from './store';

function extractCrxId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-p]{32}$/i.test(trimmed)) return trimmed.toLowerCase();
  const m1 = /chromewebstore\.google\.com\/detail\/[^/]+\/([a-p]{32})/i.exec(trimmed);
  if (m1) return m1[1].toLowerCase();
  const m2 = /chrome\.google\.com\/webstore\/detail\/[^/]+\/([a-p]{32})/i.exec(trimmed);
  if (m2) return m2[1].toLowerCase();
  return null;
}

function unzipBufferToDir(zipBuf: Buffer, targetDir: string): void {
  fs.mkdirSync(targetDir, { recursive: true });
  // Minimal pure-Node ZIP End-of-Central-Directory parser (store + deflate)
  let eocdOffset = -1;
  for (let i = zipBuf.length - 22; i >= Math.max(0, zipBuf.length - 65558); i--) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) throw new Error('Invalid ZIP archive inside CRX');
  const totalEntries = zipBuf.readUInt16LE(eocdOffset + 10);
  const cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);

  let pos = cdOffset;
  for (let idx = 0; idx < totalEntries; idx++) {
    if (zipBuf.readUInt32LE(pos) !== 0x02014b50) break;
    const compressionMethod = zipBuf.readUInt16LE(pos + 10);
    const compressedSize = zipBuf.readUInt32LE(pos + 20);
    const fileNameLen = zipBuf.readUInt16LE(pos + 28);
    const extraLen = zipBuf.readUInt16LE(pos + 30);
    const commentLen = zipBuf.readUInt16LE(pos + 32);
    const localHeaderOffset = zipBuf.readUInt32LE(pos + 42);
    const fileName = zipBuf.subarray(pos + 46, pos + 46 + fileNameLen).toString('utf8');
    pos += 46 + fileNameLen + extraLen + commentLen;

    if (!fileName || fileName.endsWith('/')) continue;
    const resolved = path.resolve(targetDir, fileName);
    if (!resolved.startsWith(path.resolve(targetDir) + path.sep)) continue;

    if (zipBuf.readUInt32LE(localHeaderOffset) !== 0x04034b50) continue;
    const lNameLen = zipBuf.readUInt16LE(localHeaderOffset + 26);
    const lExtraLen = zipBuf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
    const compressed = zipBuf.subarray(dataStart, dataStart + compressedSize);

    let out: Buffer;
    if (compressionMethod === 0) {
      out = compressed;
    } else if (compressionMethod === 8) {
      out = zlib.inflateRawSync(compressed);
    } else {
      continue;
    }

    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    fs.writeFileSync(resolved, out);
  }
}

function unpackCrx3(crxBuf: Buffer, targetDir: string): void {
  if (crxBuf.subarray(0, 4).toString('ascii') !== 'Cr24') {
    throw new Error('Not a valid CRX package');
  }
  const version = crxBuf.readUInt32LE(4);
  let zipOffset = 0;
  if (version === 3) {
    const headerLen = crxBuf.readUInt32LE(8);
    zipOffset = 12 + headerLen;
  } else if (version === 2) {
    const pubKeyLen = crxBuf.readUInt32LE(8);
    const sigLen = crxBuf.readUInt32LE(12);
    zipOffset = 16 + pubKeyLen + sigLen;
  } else {
    throw new Error(`Unsupported CRX version: ${version}`);
  }
  unzipBufferToDir(crxBuf.subarray(zipOffset), targetDir);
}

class ExtensionsManager {
  private installed: InstalledExtension[] = [];
  private runtimeIds = new Map<string, string>(); // our id -> electron extension id
  private sessions = new Set<Session>();

  private get dir(): string {
    const d = store.filePath('Extensions');
    fs.mkdirSync(d, { recursive: true });
    return d;
  }

  init() {
    this.installed = store.loadExtensions();
  }

  list(): InstalledExtension[] {
    return this.installed;
  }

  async attachSession(sess: Session) {
    if (this.sessions.has(sess)) return;
    this.sessions.add(sess);
    for (const ext of this.installed) {
      if (ext.enabled) {
        await this.loadIntoSession(sess, ext);
      }
    }
  }

  private async loadIntoSession(sess: Session, ext: InstalledExtension) {
    try {
      if (!fs.existsSync(path.join(ext.path, 'manifest.json'))) return;
      const api = (sess as unknown as { extensions?: { loadExtension: (p: string, opts?: { allowFileAccess?: boolean }) => Promise<{ id: string }> } }).extensions;
      const loaded = api?.loadExtension
        ? await api.loadExtension(ext.path, { allowFileAccess: true })
        : await sess.loadExtension(ext.path, { allowFileAccess: true });
      this.runtimeIds.set(ext.id, loaded.id);
    } catch {
      // extension incompatible or missing
    }
  }

  private async unloadFromSessions(ext: InstalledExtension) {
    const runtimeId = this.runtimeIds.get(ext.id) || ext.id;
    for (const sess of this.sessions) {
      try {
        const api = (sess as unknown as { extensions?: { removeExtension: (id: string) => void } }).extensions;
        if (api?.removeExtension) api.removeExtension(runtimeId);
        else sess.removeExtension(runtimeId);
      } catch {
        // ignore
      }
    }
  }

  private readManifestMeta(folder: string): {
    name: string;
    version: string;
    description?: string;
    popupPath?: string;
    iconUrl?: string;
  } {
    const raw = fs.readFileSync(path.join(folder, 'manifest.json'), 'utf8');
    const manifest = JSON.parse(raw);
    const name = typeof manifest.name === 'string' && !manifest.name.startsWith('__MSG_')
      ? manifest.name
      : path.basename(folder);
    const version = typeof manifest.version === 'string' ? manifest.version : '1.0';
    const description =
      typeof manifest.description === 'string' && !manifest.description.startsWith('__MSG_')
        ? manifest.description
        : undefined;
    const popupPath =
      manifest.action?.default_popup ||
      manifest.browser_action?.default_popup ||
      manifest.page_action?.default_popup;
    let iconUrl: string | undefined;
    const icons = manifest.icons || manifest.action?.default_icon;
    if (icons && typeof icons === 'object') {
      const pick = icons['128'] || icons['48'] || icons['32'] || icons['16'] || Object.values(icons)[0];
      if (typeof pick === 'string') {
        const iconFile = path.join(folder, pick);
        if (fs.existsSync(iconFile)) {
          const ext = path.extname(iconFile).slice(1) || 'png';
          iconUrl = `data:image/${ext === 'svg' ? 'svg+xml' : ext};base64,${fs.readFileSync(iconFile).toString('base64')}`;
        }
      }
    }
    return { name, version, description, popupPath, iconUrl };
  }

  async addUnpacked(parentWindow?: BrowserWindow): Promise<InstalledExtension | null> {
    const res = await dialog.showOpenDialog(parentWindow ?? BrowserWindow.getFocusedWindow()!, {
      title: 'Load Unpacked Chrome Extension',
      properties: ['openDirectory'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const folder = res.filePaths[0];
    if (!fs.existsSync(path.join(folder, 'manifest.json'))) {
      throw new Error('Selected folder does not contain a manifest.json file.');
    }
    const meta = this.readManifestMeta(folder);
    const id = 'unpacked-' + crypto.createHash('sha1').update(folder).digest('hex').slice(0, 16);
    const existing = this.installed.find((e) => e.id === id);
    if (existing) {
      await this.reload(id);
      return existing;
    }
    const entry: InstalledExtension = {
      id,
      name: meta.name,
      version: meta.version,
      description: meta.description,
      popupPath: meta.popupPath,
      iconUrl: meta.iconUrl,
      enabled: true,
      path: folder,
      pinned: true,
      fromStore: false,
    };
    this.installed.push(entry);
    store.saveExtensions(this.installed);
    for (const sess of this.sessions) {
      await this.loadIntoSession(sess, entry);
    }
    return entry;
  }

  async installFromStoreUrl(input: string): Promise<InstalledExtension> {
    const crxId = extractCrxId(input);
    if (!crxId) throw new Error('Enter a valid Chrome Web Store URL or 32-letter extension ID.');

    const existing = this.installed.find((e) => e.id === crxId);
    if (existing) return existing;

    const chromeVer = process.versions.chrome || '134.0.0.0';
    const updateUrl = `https://clients2.google.com/service/update2/crx?response=redirect&prodversion=${encodeURIComponent(
      chromeVer
    )}&acceptformat=crx2,crx3&x=id%3D${crxId}%26installsource%3Dondemand%26uc`;

    const resp = await fetch(updateUrl);
    if (!resp.ok) {
      throw new Error(`Could not download extension (${resp.status}).`);
    }
    const arrayBuf = await resp.arrayBuffer();
    const targetDir = path.join(this.dir, crxId);
    if (fs.existsSync(targetDir)) fs.rmSync(targetDir, { recursive: true, force: true });
    unpackCrx3(Buffer.from(arrayBuf), targetDir);

    if (!fs.existsSync(path.join(targetDir, 'manifest.json'))) {
      throw new Error('Downloaded package has no manifest.json.');
    }

    const meta = this.readManifestMeta(targetDir);
    const entry: InstalledExtension = {
      id: crxId,
      name: meta.name,
      version: meta.version,
      description: meta.description,
      popupPath: meta.popupPath,
      iconUrl: meta.iconUrl,
      enabled: true,
      path: targetDir,
      pinned: true,
      fromStore: true,
    };
    this.installed.push(entry);
    store.saveExtensions(this.installed);
    for (const sess of this.sessions) {
      await this.loadIntoSession(sess, entry);
    }
    return entry;
  }

  async setEnabled(id: string, enabled: boolean) {
    const ext = this.installed.find((e) => e.id === id);
    if (!ext || ext.enabled === enabled) return;
    ext.enabled = enabled;
    store.saveExtensions(this.installed);
    if (enabled) {
      for (const sess of this.sessions) await this.loadIntoSession(sess, ext);
    } else {
      await this.unloadFromSessions(ext);
    }
  }

  setPinned(id: string, pinned: boolean) {
    const ext = this.installed.find((e) => e.id === id);
    if (!ext) return;
    ext.pinned = pinned;
    store.saveExtensions(this.installed);
  }

  async reload(id: string) {
    const ext = this.installed.find((e) => e.id === id);
    if (!ext) return;
    await this.unloadFromSessions(ext);
    if (fs.existsSync(path.join(ext.path, 'manifest.json'))) {
      const meta = this.readManifestMeta(ext.path);
      ext.name = meta.name;
      ext.version = meta.version;
      ext.description = meta.description;
      ext.popupPath = meta.popupPath;
      ext.iconUrl = meta.iconUrl;
      store.saveExtensions(this.installed);
    }
    if (ext.enabled) {
      for (const sess of this.sessions) await this.loadIntoSession(sess, ext);
    }
  }

  async remove(id: string) {
    const ext = this.installed.find((e) => e.id === id);
    if (!ext) return;
    await this.unloadFromSessions(ext);
    this.installed = this.installed.filter((e) => e.id !== id);
    store.saveExtensions(this.installed);
    if (ext.fromStore && ext.path.startsWith(this.dir)) {
      try {
        fs.rmSync(ext.path, { recursive: true, force: true });
      } catch {
        // ignore
      }
    }
  }

  openPopup(id: string) {
    const ext = this.installed.find((e) => e.id === id);
    if (!ext || !ext.popupPath) return;
    const runtimeId = this.runtimeIds.get(ext.id) || ext.id;
    const win = new BrowserWindow({
      width: 380,
      height: 520,
      title: ext.name,
      autoHideMenuBar: true,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    win.loadURL(`chrome-extension://${runtimeId}/${ext.popupPath.replace(/^\/+/, '')}`);
  }
}

export const extensionsManager = new ExtensionsManager();
