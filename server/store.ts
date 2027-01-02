import fs from 'fs';
import path from 'path';
import type {
  AabBackupRecord,
  AppRecord,
  EnquiryRecord,
  StoredApkRecord,
  WebsiteSettings,
} from '../src/types.ts';
import { INITIAL_APPS } from './seed.ts';

export interface StoreSchema {
  schemaVersion: number;
  updatedAt: string;
  adminEmail: string | null;
  adminPasswordHash: string | null;
  settings: WebsiteSettings;
  storedApks: StoredApkRecord[];
  storedAabs: AabBackupRecord[];
  apps: AppRecord[];
  enquiries: EnquiryRecord[];
}

export const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
export const APKS_DIR = path.join(DATA_DIR, 'apks');
export const AAB_VAULT_DIR = path.join(DATA_DIR, 'aab-vault');
export const AAB_TMP_DIR = path.join(AAB_VAULT_DIR, '.tmp');

export const DEFAULT_SETTINGS: WebsiteSettings = {
  siteTitle: 'Vashiv Digital',
  tagline: 'Technology. Apps. Innovation.',
  publisherName: 'Lakshmi Narayanan .N',
  contactEmail: '',
  whatsappNumber: '',
  socialGithub: '',
  socialLinkedin: '',
  socialX: '',
  socialYoutube: '',
  globalNotice: '',
};

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  if (!fs.existsSync(APKS_DIR)) {
    fs.mkdirSync(APKS_DIR, { recursive: true });
  }
  if (!fs.existsSync(AAB_VAULT_DIR)) {
    fs.mkdirSync(AAB_VAULT_DIR, { recursive: true });
  }
  if (!fs.existsSync(AAB_TMP_DIR)) {
    fs.mkdirSync(AAB_TMP_DIR, { recursive: true });
  }
}

function defaultStore(): StoreSchema {
  return {
    schemaVersion: 3,
    updatedAt: new Date().toISOString(),
    adminEmail: null,
    adminPasswordHash: null,
    settings: { ...DEFAULT_SETTINGS },
    storedApks: [],
    storedAabs: [],
    apps: structuredClone(INITIAL_APPS),
    enquiries: [],
  };
}

let cachedStore: StoreSchema | null = null;

export function readStore(): StoreSchema {
  if (cachedStore) return cachedStore;
  ensureDirs();
  if (!fs.existsSync(STORE_PATH)) {
    const initial = defaultStore();
    writeStore(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreSchema>;
    if (!parsed || !Array.isArray(parsed.apps)) {
      const fallback = defaultStore();
      writeStore(fallback);
      return fallback;
    }
    const normalized: StoreSchema = {
      schemaVersion: 3,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      adminEmail: typeof parsed.adminEmail === 'string' ? parsed.adminEmail : null,
      adminPasswordHash: typeof parsed.adminPasswordHash === 'string' ? parsed.adminPasswordHash : null,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
      },
      storedApks: Array.isArray(parsed.storedApks) ? parsed.storedApks : [],
      storedAabs: Array.isArray(parsed.storedAabs) ? parsed.storedAabs : [],
      apps: parsed.apps,
      enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
    };
    cachedStore = normalized;
    return normalized;
  } catch {
    try {
      if (fs.existsSync(STORE_PATH)) {
        fs.copyFileSync(STORE_PATH, `${STORE_PATH}.corrupt-${Date.now()}.bak`);
      }
    } catch {
      // Ignore backup write error
    }
    const fallback = defaultStore();
    writeStore(fallback);
    return fallback;
  }
}

export function writeStore(next: StoreSchema): void {
  ensureDirs();
  next.updatedAt = new Date().toISOString();
  const tmpPath = `${STORE_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
  cachedStore = next;
}

export function getPublicApps(): AppRecord[] {
  return readStore().apps.filter((app) => app.published);
}

export function getAllApps(): AppRecord[] {
  return readStore().apps;
}

export function getAppBySlug(slug: string, includeUnpublished = false): AppRecord | undefined {
  const apps = readStore().apps;
  return apps.find((a) => a.slug === slug && (includeUnpublished || a.published));
}

export function getAppById(id: string): AppRecord | undefined {
  return readStore().apps.find((a) => a.id === id);
}

/**
 * Validates that URLs are safe http(s) or approved local relative paths.
 * Blocks javascript:, data:, vbscript:, and protocol-relative bypasses.
 */
export function isSafeMediaOrLinkUrl(value: string, allowRelative = false): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (allowRelative) {
    if (
      trimmed.startsWith('/src/assets/') ||
      trimmed.startsWith('/uploads/') ||
      trimmed.startsWith('/icon.svg') ||
      trimmed.startsWith('/api/downloads/')
    ) {
      return !trimmed.includes('..') && !trimmed.includes('\\');
    }
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidStoredApkFilename(name: string | undefined): boolean {
  if (!name) return false;
  return /^[a-f0-9-]+\.apk$/i.test(name.trim());
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length >= 2 && slug.length <= 64;
}

export function isValidSha256(hash: string): boolean {
  const trimmed = hash.trim();
  if (!trimmed) return true;
  return /^[a-fA-F0-9]{64}$/.test(trimmed);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
