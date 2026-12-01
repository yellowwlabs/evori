import { app, DownloadItem as ElectronDownloadItem, Session, shell } from 'electron';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { DownloadItem } from '../shared/types';
import { store } from './store';

class DownloadsManager {
  private items: DownloadItem[] = [];
  private activeHandles = new Map<string, ElectronDownloadItem>();
  private attachedSessions = new WeakSet<Session>();
  private onChange: (() => void) | null = null;
  private getFolderForWebContents: ((webContentsId: number) => { folder: string; ask: boolean; shy: boolean }) | null = null;

  init(
    onChange: () => void,
    getFolderForWebContents: (webContentsId: number) => { folder: string; ask: boolean; shy: boolean }
  ) {
    this.onChange = onChange;
    this.getFolderForWebContents = getFolderForWebContents;
    this.items = store.loadDownloads();
  }

  list(): DownloadItem[] {
    return this.items;
  }

  attachSession(sess: Session) {
    if (this.attachedSessions.has(sess)) return;
    this.attachedSessions.add(sess);

    sess.on('will-download', (_event, item, webContents) => {
      const id = crypto.randomUUID();
      const info = this.getFolderForWebContents?.(webContents.id) ?? {
        folder: app.getPath('downloads'),
        ask: false,
        shy: false,
      };

      const filename = item.getFilename() || 'download';
      if (!info.ask) {
        const targetDir = info.folder || app.getPath('downloads');
        fs.mkdirSync(targetDir, { recursive: true });
        const uniquePath = this.uniqueFilePath(path.join(targetDir, filename));
        item.setSavePath(uniquePath);
      }

      const record: DownloadItem = {
        id,
        filename,
        url: info.shy ? undefined : item.getURL(),
        savePath: item.getSavePath() || path.join(info.folder || app.getPath('downloads'), filename),
        totalBytes: item.getTotalBytes(),
        receivedBytes: 0,
        state: 'progressing',
        startedAt: Date.now(),
      };

      this.activeHandles.set(id, item);
      this.items.unshift(record);
      this.persist();
      this.onChange?.();

      item.on('updated', (_ev, state) => {
        const entry = this.items.find((d) => d.id === id);
        if (!entry) return;
        entry.receivedBytes = item.getReceivedBytes();
        entry.totalBytes = item.getTotalBytes();
        entry.savePath = item.getSavePath() || entry.savePath;
        entry.filename = path.basename(entry.savePath) || entry.filename;
        if (state === 'interrupted') {
          entry.state = 'interrupted';
        } else if (item.isPaused()) {
          entry.state = 'paused';
        } else {
          entry.state = 'progressing';
        }
        this.onChange?.();
      });

      item.once('done', (_ev, state) => {
        this.activeHandles.delete(id);
        const entry = this.items.find((d) => d.id === id);
        if (!entry) return;
        entry.receivedBytes = item.getReceivedBytes();
        entry.totalBytes = item.getTotalBytes() || entry.receivedBytes;
        entry.savePath = item.getSavePath() || entry.savePath;
        entry.finishedAt = Date.now();
        entry.state =
          state === 'completed'
            ? 'completed'
            : state === 'cancelled'
            ? 'cancelled'
            : 'interrupted';
        this.persist();
        this.onChange?.();
      });
    });
  }

  private uniqueFilePath(desired: string): string {
    if (!fs.existsSync(desired)) return desired;
    const ext = path.extname(desired);
    const base = path.basename(desired, ext);
    const dir = path.dirname(desired);
    let n = 1;
    while (fs.existsSync(path.join(dir, `${base} (${n})${ext}`))) {
      n++;
    }
    return path.join(dir, `${base} (${n})${ext}`);
  }

  pauseOrResume(id: string) {
    const handle = this.activeHandles.get(id);
    if (!handle) return;
    if (handle.isPaused()) handle.resume();
    else handle.pause();
    const entry = this.items.find((d) => d.id === id);
    if (entry) entry.state = handle.isPaused() ? 'paused' : 'progressing';
    this.onChange?.();
  }

  cancel(id: string) {
    const handle = this.activeHandles.get(id);
    if (handle) handle.cancel();
  }

  openFile(id: string) {
    const entry = this.items.find((d) => d.id === id);
    if (entry && entry.savePath && fs.existsSync(entry.savePath)) {
      shell.openPath(entry.savePath);
    }
  }

  revealInExplorer(id: string) {
    const entry = this.items.find((d) => d.id === id);
    if (entry && entry.savePath && fs.existsSync(entry.savePath)) {
      shell.showItemInFolder(entry.savePath);
    }
  }

  remove(id: string) {
    this.items = this.items.filter((d) => d.id !== id);
    this.persist();
    this.onChange?.();
  }

  clearAll() {
    this.items = this.items.filter((d) => d.state === 'progressing' || d.state === 'paused');
    this.persist();
    this.onChange?.();
  }

  forgetUrls() {
    for (const item of this.items) {
      delete item.url;
    }
    this.persist();
    this.onChange?.();
  }

  private persist() {
    store.saveDownloads(this.items);
  }
}

export const downloadsManager = new DownloadsManager();
