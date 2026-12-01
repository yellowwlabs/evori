import { safeStorage } from 'electron';
import crypto from 'crypto';
import { CredentialEntry } from '../shared/types';
import { store } from './store';

interface StoredCredential {
  id: string;
  host: string;
  username: string;
  encryptedPassword: string; // base64
  dpapi: boolean;
  lastUsed?: number;
  httpOnly?: boolean;
}

const FALLBACK_KEY = crypto
  .createHash('sha256')
  .update(`evori-vault-${process.env.COMPUTERNAME || 'win'}-${process.env.USERNAME || 'user'}`)
  .digest();

function encryptSecret(plain: string): { encryptedPassword: string; dpapi: boolean } {
  try {
    if (safeStorage.isEncryptionAvailable()) {
      const buf = safeStorage.encryptString(plain);
      return { encryptedPassword: buf.toString('base64'), dpapi: true };
    }
  } catch {
    // fallback if safeStorage unavailable in headless test
  }
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', FALLBACK_KEY, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    encryptedPassword: Buffer.concat([iv, tag, enc]).toString('base64'),
    dpapi: false,
  };
}

function decryptSecret(record: StoredCredential): string {
  try {
    const raw = Buffer.from(record.encryptedPassword, 'base64');
    if (record.dpapi && safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(raw);
    }
    if (!record.dpapi && raw.length > 28) {
      const iv = raw.subarray(0, 12);
      const tag = raw.subarray(12, 28);
      const enc = raw.subarray(28);
      const decipher = crypto.createDecipheriv('aes-256-gcm', FALLBACK_KEY, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
    }
  } catch {
    // decryption failure
  }
  return '';
}

export function registrableDomain(host: string): string {
  const clean = host.toLowerCase().replace(/^www\./, '');
  const parts = clean.split('.').filter(Boolean);
  if (parts.length <= 2) return clean;
  const twoPartTlds = new Set(['co.uk', 'org.uk', 'com.au', 'co.jp', 'co.in', 'com.br']);
  const lastTwo = parts.slice(-2).join('.');
  if (twoPartTlds.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

class VaultManager {
  private items: StoredCredential[] = [];
  private loaded = false;

  private ensureLoaded() {
    if (this.loaded) return;
    this.items = store.readJson<StoredCredential[]>('vault.json', []);
    this.loaded = true;
  }

  private persist() {
    store.writeJson('vault.json', this.items);
  }

  listPublic(): CredentialEntry[] {
    this.ensureLoaded();
    return this.items
      .map((item) => ({
        id: item.id,
        host: item.host,
        username: item.username,
        lastUsed: item.lastUsed,
        httpOnly: item.httpOnly,
      }))
      .sort((a, b) => (b.lastUsed || 0) - (a.lastUsed || 0));
  }

  matchingForHost(host: string, includePasswords = false): CredentialEntry[] {
    this.ensureLoaded();
    const target = host.toLowerCase();
    const targetDomain = registrableDomain(target);
    return this.items
      .filter((item) => {
        const h = item.host.toLowerCase();
        return h === target || registrableDomain(h) === targetDomain;
      })
      .sort((a, b) => {
        const aExact = a.host.toLowerCase() === target ? 1 : 0;
        const bExact = b.host.toLowerCase() === target ? 1 : 0;
        if (aExact !== bExact) return bExact - aExact;
        return (b.lastUsed || 0) - (a.lastUsed || 0);
      })
      .map((item) => ({
        id: item.id,
        host: item.host,
        username: item.username,
        password: includePasswords ? decryptSecret(item) : undefined,
        lastUsed: item.lastUsed,
        httpOnly: item.httpOnly,
      }));
  }

  reveal(id: string): string | null {
    this.ensureLoaded();
    const found = this.items.find((i) => i.id === id);
    return found ? decryptSecret(found) : null;
  }

  saveCredential(host: string, username: string, password: string, httpOnly = false): CredentialEntry {
    this.ensureLoaded();
    const cleanHost = host.toLowerCase().trim();
    const cleanUser = username.trim();
    const { encryptedPassword, dpapi } = encryptSecret(password);
    const existingIdx = this.items.findIndex(
      (i) => i.host.toLowerCase() === cleanHost && i.username === cleanUser
    );
    const now = Date.now();
    let saved: StoredCredential;
    if (existingIdx !== -1) {
      saved = {
        ...this.items[existingIdx],
        encryptedPassword,
        dpapi,
        lastUsed: now,
        httpOnly,
      };
      this.items[existingIdx] = saved;
    } else {
      saved = {
        id: crypto.randomUUID(),
        host: cleanHost,
        username: cleanUser,
        encryptedPassword,
        dpapi,
        lastUsed: now,
        httpOnly,
      };
      this.items.unshift(saved);
    }
    this.persist();
    return {
      id: saved.id,
      host: saved.host,
      username: saved.username,
      lastUsed: saved.lastUsed,
      httpOnly: saved.httpOnly,
    };
  }

  deleteCredential(id: string): void {
    this.ensureLoaded();
    this.items = this.items.filter((i) => i.id !== id);
    this.persist();
  }

  markUsed(id: string): void {
    this.ensureLoaded();
    const found = this.items.find((i) => i.id === id);
    if (found) {
      found.lastUsed = Date.now();
      this.persist();
    }
  }
}

export const vault = new VaultManager();
