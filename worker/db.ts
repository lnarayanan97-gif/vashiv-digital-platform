import { INITIAL_APPS } from '../server/seed.ts';
import type {
  AabBackupRecord,
  AppRecord,
  EnquiryRecord,
  EnquiryStatus,
  ReleaseEntry,
  StoredApkRecord,
  WebsiteSettings,
} from '../src/types.ts';
import { generateRandomSecretHex } from './security.ts';
import { DEFAULT_SETTINGS } from './types.ts';

interface AppRow {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  category: string;
  short_description: string;
  full_description: string;
  icon_url: string;
  screenshots_json: string;
  features_json: string;
  languages_json: string;
  technologies_json: string;
  backend_architecture: string;
  release_status: AppRecord['releaseStatus'];
  version: string;
  last_updated: string;
  min_android: string;
  apk_size: string;
  apk_url: string;
  stored_apk_filename: string | null;
  sha256: string;
  play_store_url: string;
  package_id: string;
  featured: number;
  published: number;
  download_available: number;
  offline_capable: number;
  accent_tone: AppRecord['accentTone'];
  preview_kind: AppRecord['previewKind'];
  download_count: number;
  sort_order: number;
}

interface ReleaseRow {
  id: string;
  app_id: string;
  version: string;
  release_date: string;
  file_size: string | null;
  min_android: string | null;
  sha256: string | null;
  apk_url: string | null;
  stored_apk_filename: string | null;
  notes: string;
  is_current: number;
}

interface StoredApkRow {
  id: string;
  filename: string;
  original_name: string;
  app_id: string | null;
  app_name: string | null;
  version: string;
  byte_size: number;
  formatted_size: string;
  sha256: string;
  uploaded_at: string;
}

interface SettingsRow {
  site_title: string;
  tagline: string;
  publisher_name: string;
  contact_email: string;
  whatsapp_number: string;
  social_github: string;
  social_linkedin: string;
  social_x: string;
  social_youtube: string;
  global_notice: string;
}

interface EnquiryRow {
  id: string;
  name: string;
  email: string;
  project_type: string;
  message: string;
  privacy_consent: number;
  status: EnquiryStatus;
  created_at: string;
}

interface AabBackupRow {
  id: string;
  app_id: string | null;
  app_name: string;
  package_id: string;
  version_name: string;
  version_code: number;
  original_filename: string;
  r2_object_key: string;
  byte_size: number;
  formatted_size: string;
  sha256: string;
  signed_verified: number;
  bundle_verified: number;
  notes: string;
  uploaded_by: string;
  uploaded_at: string;
}

export interface AabUploadPart {
  partNumber: number;
  etag: string;
  byteSize: number;
}

export interface AabUploadSession {
  id: string;
  r2UploadId: string;
  r2ObjectKey: string;
  originalFilename: string;
  appId: string | null;
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  notes: string;
  totalBytes: number;
  parts: AabUploadPart[];
  uploadedBy: string;
  createdAt: string;
  expiresAt: number;
}

interface AabUploadSessionRow {
  id: string;
  r2_upload_id: string;
  r2_object_key: string;
  original_filename: string;
  app_id: string | null;
  app_name: string;
  package_id: string;
  version_name: string;
  version_code: number;
  notes: string;
  total_bytes: number;
  parts_json: string;
  uploaded_by: string;
  created_at: string;
  expires_at: number;
}

function parseJsonStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function rowToRelease(r: ReleaseRow): ReleaseEntry {
  return {
    id: r.id,
    version: r.version,
    releaseDate: r.release_date,
    fileSize: r.file_size || undefined,
    minAndroid: r.min_android || undefined,
    sha256: r.sha256 || undefined,
    apkUrl: r.apk_url || undefined,
    storedApkFilename: r.stored_apk_filename || undefined,
    notes: r.notes,
    isCurrent: r.is_current === 1,
  };
}

function rowToApp(row: AppRow, releases: ReleaseEntry[]): AppRecord {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    tagline: row.tagline,
    category: row.category,
    shortDescription: row.short_description,
    fullDescription: row.full_description,
    iconUrl: row.icon_url,
    screenshots: parseJsonStringArray(row.screenshots_json),
    features: parseJsonStringArray(row.features_json),
    languages: parseJsonStringArray(row.languages_json),
    technologies: parseJsonStringArray(row.technologies_json),
    backendArchitecture: row.backend_architecture,
    releaseStatus: row.release_status,
    version: row.version,
    lastUpdated: row.last_updated,
    minAndroid: row.min_android,
    apkSize: row.apk_size,
    apkUrl: row.apk_url,
    storedApkFilename: row.stored_apk_filename || undefined,
    sha256: row.sha256,
    playStoreUrl: row.play_store_url,
    packageId: row.package_id,
    featured: row.featured === 1,
    published: row.published === 1,
    downloadAvailable: row.download_available === 1,
    offlineCapable: row.offline_capable === 1,
    accentTone: row.accent_tone,
    releases,
    previewKind: row.preview_kind,
    downloadCount: row.download_count || 0,
  };
}

function rowToStoredApk(r: StoredApkRow): StoredApkRecord {
  return {
    id: r.id,
    filename: r.filename,
    originalName: r.original_name,
    appId: r.app_id,
    appName: r.app_name,
    version: r.version,
    byteSize: r.byte_size,
    formattedSize: r.formatted_size,
    sha256: r.sha256,
    uploadedAt: r.uploaded_at,
  };
}

function rowToEnquiry(r: EnquiryRow): EnquiryRecord {
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    projectType: r.project_type,
    message: r.message,
    privacyConsent: r.privacy_consent === 1,
    status: r.status,
    createdAt: r.created_at,
  };
}

function rowToAabBackup(r: AabBackupRow): AabBackupRecord {
  return {
    id: r.id,
    appId: r.app_id,
    appName: r.app_name,
    packageId: r.package_id,
    versionName: r.version_name,
    versionCode: r.version_code,
    originalFilename: r.original_filename,
    r2ObjectKey: r.r2_object_key,
    byteSize: r.byte_size,
    formattedSize: r.formatted_size,
    sha256: r.sha256,
    signedVerified: r.signed_verified === 1,
    bundleVerified: r.bundle_verified === 1,
    notes: r.notes || '',
    uploadedBy: r.uploaded_by,
    uploadedAt: r.uploaded_at,
  };
}

function rowToAabUploadSession(r: AabUploadSessionRow): AabUploadSession {
  let parts: AabUploadPart[] = [];
  try {
    const parsed = JSON.parse(r.parts_json) as unknown;
    if (Array.isArray(parsed)) {
      parts = parsed.filter(
        (p): p is AabUploadPart =>
          Boolean(p) &&
          typeof p === 'object' &&
          typeof (p as AabUploadPart).partNumber === 'number' &&
          typeof (p as AabUploadPart).etag === 'string' &&
          typeof (p as AabUploadPart).byteSize === 'number'
      );
    }
  } catch {
    parts = [];
  }
  return {
    id: r.id,
    r2UploadId: r.r2_upload_id,
    r2ObjectKey: r.r2_object_key,
    originalFilename: r.original_filename,
    appId: r.app_id,
    appName: r.app_name,
    packageId: r.package_id,
    versionName: r.version_name,
    versionCode: r.version_code,
    notes: r.notes || '',
    totalBytes: r.total_bytes,
    parts,
    uploadedBy: r.uploaded_by,
    createdAt: r.created_at,
    expiresAt: r.expires_at,
  };
}

let schemaReady = false;

/**
 * Ensures all required D1 tables and initial seed records exist cleanly,
 * even if the database was freshly created before running Wrangler migrations.
 */
export async function ensureSchema(db: D1Database): Promise<void> {
  if (schemaReady) return;

  const statements = [
    `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK (id = 1), site_title TEXT NOT NULL DEFAULT 'Vashiv Digital', tagline TEXT NOT NULL DEFAULT 'Technology. Apps. Innovation.', publisher_name TEXT NOT NULL DEFAULT 'Lakshmi Narayanan .N', contact_email TEXT NOT NULL DEFAULT '', whatsapp_number TEXT NOT NULL DEFAULT '', social_github TEXT NOT NULL DEFAULT '', social_linkedin TEXT NOT NULL DEFAULT '', social_x TEXT NOT NULL DEFAULT '', social_youtube TEXT NOT NULL DEFAULT '', global_notice TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS apps (id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, tagline TEXT NOT NULL, category TEXT NOT NULL, short_description TEXT NOT NULL, full_description TEXT NOT NULL, icon_url TEXT NOT NULL DEFAULT '', screenshots_json TEXT NOT NULL DEFAULT '[]', features_json TEXT NOT NULL DEFAULT '[]', languages_json TEXT NOT NULL DEFAULT '["English"]', technologies_json TEXT NOT NULL DEFAULT '[]', backend_architecture TEXT NOT NULL DEFAULT '', release_status TEXT NOT NULL DEFAULT 'Coming Soon', version TEXT NOT NULL DEFAULT 'Not yet released', last_updated TEXT NOT NULL DEFAULT 'Not yet published', min_android TEXT NOT NULL DEFAULT 'To be announced', apk_size TEXT NOT NULL DEFAULT 'Not yet packaged', apk_url TEXT NOT NULL DEFAULT '', stored_apk_filename TEXT, sha256 TEXT NOT NULL DEFAULT '', play_store_url TEXT NOT NULL DEFAULT '', package_id TEXT NOT NULL DEFAULT '', featured INTEGER NOT NULL DEFAULT 0, published INTEGER NOT NULL DEFAULT 1, download_available INTEGER NOT NULL DEFAULT 0, offline_capable INTEGER NOT NULL DEFAULT 0, accent_tone TEXT NOT NULL DEFAULT 'emerald', preview_kind TEXT NOT NULL DEFAULT 'generic', download_count INTEGER NOT NULL DEFAULT 0, sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS idx_apps_slug ON apps(slug)`,
    `CREATE INDEX IF NOT EXISTS idx_apps_published_sort ON apps(published, sort_order)`,
    `CREATE TABLE IF NOT EXISTS releases (id TEXT PRIMARY KEY, app_id TEXT NOT NULL, version TEXT NOT NULL, release_date TEXT NOT NULL, file_size TEXT, min_android TEXT, sha256 TEXT, apk_url TEXT, stored_apk_filename TEXT, notes TEXT NOT NULL, is_current INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, FOREIGN KEY (app_id) REFERENCES apps(id) ON DELETE CASCADE)`,
    `CREATE INDEX IF NOT EXISTS idx_releases_app_id ON releases(app_id, created_at DESC)`,
    `CREATE TABLE IF NOT EXISTS stored_apks (id TEXT PRIMARY KEY, filename TEXT NOT NULL UNIQUE, original_name TEXT NOT NULL, app_id TEXT, app_name TEXT, version TEXT NOT NULL, byte_size INTEGER NOT NULL, formatted_size TEXT NOT NULL, sha256 TEXT NOT NULL, uploaded_at TEXT NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS idx_stored_apks_app_id ON stored_apks(app_id)`,
    `CREATE TABLE IF NOT EXISTS enquiries (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, project_type TEXT NOT NULL, message TEXT NOT NULL, privacy_consent INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'New', created_at TEXT NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS idx_enquiries_status_created ON enquiries(status, created_at DESC)`,
    `CREATE TABLE IF NOT EXISTS revoked_tokens (jti TEXT PRIMARY KEY, expires_at INTEGER NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS idx_revoked_tokens_expires ON revoked_tokens(expires_at)`,
    `CREATE TABLE IF NOT EXISTS rate_limits (bucket_key TEXT PRIMARY KEY, count INTEGER NOT NULL, reset_at INTEGER NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS aab_backups (id TEXT PRIMARY KEY, app_id TEXT, app_name TEXT NOT NULL, package_id TEXT NOT NULL, version_name TEXT NOT NULL, version_code INTEGER NOT NULL, original_filename TEXT NOT NULL, r2_object_key TEXT NOT NULL UNIQUE, byte_size INTEGER NOT NULL, formatted_size TEXT NOT NULL, sha256 TEXT NOT NULL, signed_verified INTEGER NOT NULL DEFAULT 1, bundle_verified INTEGER NOT NULL DEFAULT 1, notes TEXT NOT NULL DEFAULT '', uploaded_by TEXT NOT NULL, uploaded_at TEXT NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS idx_aab_backups_package_ver ON aab_backups(package_id, version_code DESC)`,
    `CREATE INDEX IF NOT EXISTS idx_aab_backups_uploaded_at ON aab_backups(uploaded_at DESC)`,
    `CREATE TABLE IF NOT EXISTS aab_upload_sessions (id TEXT PRIMARY KEY, r2_upload_id TEXT NOT NULL, r2_object_key TEXT NOT NULL UNIQUE, original_filename TEXT NOT NULL, app_id TEXT, app_name TEXT NOT NULL, package_id TEXT NOT NULL, version_name TEXT NOT NULL, version_code INTEGER NOT NULL, notes TEXT NOT NULL DEFAULT '', total_bytes INTEGER NOT NULL, parts_json TEXT NOT NULL DEFAULT '[]', uploaded_by TEXT NOT NULL, created_at TEXT NOT NULL, expires_at INTEGER NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS idx_aab_upload_sessions_expires ON aab_upload_sessions(expires_at)`,
  ];

  await db.batch(statements.map((sql) => db.prepare(sql)));

  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT OR IGNORE INTO settings (id, site_title, tagline, publisher_name, contact_email, whatsapp_number, social_github, social_linkedin, social_x, social_youtube, global_notice, updated_at)
       VALUES (1, ?, ?, ?, '', '', '', '', '', '', '', ?)`
    )
    .bind(DEFAULT_SETTINGS.siteTitle, DEFAULT_SETTINGS.tagline, DEFAULT_SETTINGS.publisherName, now)
    .run();

  const seeded = await db.prepare(`SELECT value FROM meta WHERE key = 'seed_done'`).first<{ value: string }>();
  if (!seeded) {
    const countRow = await db.prepare(`SELECT COUNT(*) AS cnt FROM apps`).first<{ cnt: number }>();
    if ((countRow?.cnt ?? 0) === 0) {
      const inserts = INITIAL_APPS.map((app, index) =>
        db
          .prepare(
            `INSERT OR IGNORE INTO apps (
              id, slug, name, tagline, category, short_description, full_description,
              icon_url, screenshots_json, features_json, languages_json, technologies_json,
              backend_architecture, release_status, version, last_updated, min_android,
              apk_size, apk_url, stored_apk_filename, sha256, play_store_url, package_id,
              featured, published, download_available, offline_capable, accent_tone, preview_kind,
              download_count, sort_order, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            app.id,
            app.slug,
            app.name,
            app.tagline,
            app.category,
            app.shortDescription,
            app.fullDescription,
            app.iconUrl,
            JSON.stringify(app.screenshots),
            JSON.stringify(app.features),
            JSON.stringify(app.languages),
            JSON.stringify(app.technologies),
            app.backendArchitecture,
            app.releaseStatus,
            app.version,
            app.lastUpdated,
            app.minAndroid,
            app.apkSize,
            app.apkUrl,
            app.storedApkFilename || null,
            app.sha256,
            app.playStoreUrl,
            app.packageId,
            app.featured ? 1 : 0,
            app.published ? 1 : 0,
            app.downloadAvailable ? 1 : 0,
            app.offlineCapable ? 1 : 0,
            app.accentTone,
            app.previewKind,
            app.downloadCount || 0,
            index + 1,
            now,
            now
          )
      );
      await db.batch(inserts);
    }
    await db
      .prepare(`INSERT OR REPLACE INTO meta (key, value, updated_at) VALUES ('seed_done', '1', ?)`)
      .bind(now)
      .run();
  }

  schemaReady = true;
}

export async function getMeta(db: D1Database, key: string): Promise<string | null> {
  const row = await db.prepare(`SELECT value FROM meta WHERE key = ?`).bind(key).first<{ value: string }>();
  return row?.value ?? null;
}

export async function setMeta(db: D1Database, key: string, value: string): Promise<void> {
  await db
    .prepare(`INSERT OR REPLACE INTO meta (key, value, updated_at) VALUES (?, ?, ?)`)
    .bind(key, value, new Date().toISOString())
    .run();
}

export async function getOrCreateSessionSecret(db: D1Database, envSecret?: string): Promise<string> {
  const trimmed = (envSecret || '').trim();
  if (trimmed.length >= 16) return trimmed;
  const existing = await getMeta(db, 'session_secret');
  if (existing && existing.length >= 32) return existing;
  const generated = generateRandomSecretHex();
  await db
    .prepare(`INSERT OR IGNORE INTO meta (key, value, updated_at) VALUES ('session_secret', ?, ?)`)
    .bind(generated, new Date().toISOString())
    .run();
  return (await getMeta(db, 'session_secret')) || generated;
}

export async function isTokenRevoked(db: D1Database, jti: string): Promise<boolean> {
  const row = await db
    .prepare(`SELECT jti FROM revoked_tokens WHERE jti = ?`)
    .bind(jti)
    .first<{ jti: string }>();
  return Boolean(row);
}

export async function revokeToken(db: D1Database, jti: string, expiresAt: number): Promise<void> {
  const now = Date.now();
  await db.batch([
    db.prepare(`DELETE FROM revoked_tokens WHERE expires_at < ?`).bind(now),
    db.prepare(`INSERT OR REPLACE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)`).bind(jti, expiresAt),
  ]);
}

export async function checkRateLimit(
  db: D1Database,
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<boolean> {
  const now = Date.now();
  const row = await db
    .prepare(`SELECT count, reset_at FROM rate_limits WHERE bucket_key = ?`)
    .bind(key)
    .first<{ count: number; reset_at: number }>();

  if (!row || now > row.reset_at) {
    await db
      .prepare(`INSERT OR REPLACE INTO rate_limits (bucket_key, count, reset_at) VALUES (?, 1, ?)`)
      .bind(key, now + windowMs)
      .run();
    return true;
  }
  if (row.count >= maxRequests) return false;
  await db
    .prepare(`UPDATE rate_limits SET count = count + 1 WHERE bucket_key = ?`)
    .bind(key)
    .run();
  return true;
}

export async function getSettings(db: D1Database): Promise<WebsiteSettings> {
  const row = await db.prepare(`SELECT * FROM settings WHERE id = 1`).first<SettingsRow>();
  if (!row) return { ...DEFAULT_SETTINGS };
  return {
    siteTitle: row.site_title || DEFAULT_SETTINGS.siteTitle,
    tagline: row.tagline || DEFAULT_SETTINGS.tagline,
    publisherName: row.publisher_name || DEFAULT_SETTINGS.publisherName,
    contactEmail: row.contact_email || '',
    whatsappNumber: row.whatsapp_number || '',
    socialGithub: row.social_github || '',
    socialLinkedin: row.social_linkedin || '',
    socialX: row.social_x || '',
    socialYoutube: row.social_youtube || '',
    globalNotice: row.global_notice || '',
  };
}

export async function saveSettings(db: D1Database, next: WebsiteSettings): Promise<WebsiteSettings> {
  await db
    .prepare(
      `INSERT OR REPLACE INTO settings (
        id, site_title, tagline, publisher_name, contact_email, whatsapp_number,
        social_github, social_linkedin, social_x, social_youtube, global_notice, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      next.siteTitle,
      next.tagline,
      next.publisherName,
      next.contactEmail,
      next.whatsappNumber,
      next.socialGithub,
      next.socialLinkedin,
      next.socialX,
      next.socialYoutube,
      next.globalNotice,
      new Date().toISOString()
    )
    .run();
  return next;
}

async function fetchReleasesMap(db: D1Database, appIds?: string[]): Promise<Map<string, ReleaseEntry[]>> {
  const map = new Map<string, ReleaseEntry[]>();
  let rows: D1Result<ReleaseRow>;
  if (appIds && appIds.length === 1) {
    rows = await db
      .prepare(`SELECT * FROM releases WHERE app_id = ? ORDER BY created_at DESC`)
      .bind(appIds[0])
      .all<ReleaseRow>();
  } else {
    rows = await db.prepare(`SELECT * FROM releases ORDER BY created_at DESC`).all<ReleaseRow>();
  }
  for (const r of rows.results || []) {
    const list = map.get(r.app_id) || [];
    list.push(rowToRelease(r));
    map.set(r.app_id, list);
  }
  return map;
}

export async function getAllApps(db: D1Database, publishedOnly = false): Promise<AppRecord[]> {
  const appsRes = publishedOnly
    ? await db.prepare(`SELECT * FROM apps WHERE published = 1 ORDER BY sort_order ASC, created_at ASC`).all<AppRow>()
    : await db.prepare(`SELECT * FROM apps ORDER BY sort_order ASC, created_at ASC`).all<AppRow>();
  const rows = appsRes.results || [];
  if (rows.length === 0) return [];
  const relMap = await fetchReleasesMap(db);
  return rows.map((row) => rowToApp(row, relMap.get(row.id) || []));
}

export async function getAppBySlug(
  db: D1Database,
  slug: string,
  includeUnpublished = false
): Promise<AppRecord | null> {
  const row = includeUnpublished
    ? await db.prepare(`SELECT * FROM apps WHERE slug = ?`).bind(slug).first<AppRow>()
    : await db.prepare(`SELECT * FROM apps WHERE slug = ? AND published = 1`).bind(slug).first<AppRow>();
  if (!row) return null;
  const relMap = await fetchReleasesMap(db, [row.id]);
  return rowToApp(row, relMap.get(row.id) || []);
}

export async function getAppById(db: D1Database, id: string): Promise<AppRecord | null> {
  const row = await db.prepare(`SELECT * FROM apps WHERE id = ?`).bind(id).first<AppRow>();
  if (!row) return null;
  const relMap = await fetchReleasesMap(db, [row.id]);
  return rowToApp(row, relMap.get(row.id) || []);
}

export async function createApp(db: D1Database, app: AppRecord): Promise<AppRecord> {
  const now = new Date().toISOString();
  const maxOrderRow = await db.prepare(`SELECT MAX(sort_order) AS mx FROM apps`).first<{ mx: number | null }>();
  const nextOrder = (maxOrderRow?.mx ?? 0) + 1;

  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO apps (
          id, slug, name, tagline, category, short_description, full_description,
          icon_url, screenshots_json, features_json, languages_json, technologies_json,
          backend_architecture, release_status, version, last_updated, min_android,
          apk_size, apk_url, stored_apk_filename, sha256, play_store_url, package_id,
          featured, published, download_available, offline_capable, accent_tone, preview_kind,
          download_count, sort_order, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`
      )
      .bind(
        app.id,
        app.slug,
        app.name,
        app.tagline,
        app.category,
        app.shortDescription,
        app.fullDescription,
        app.iconUrl,
        JSON.stringify(app.screenshots),
        JSON.stringify(app.features),
        JSON.stringify(app.languages),
        JSON.stringify(app.technologies),
        app.backendArchitecture,
        app.releaseStatus,
        app.version,
        app.lastUpdated,
        app.minAndroid,
        app.apkSize,
        app.apkUrl,
        app.storedApkFilename || null,
        app.sha256,
        app.playStoreUrl,
        app.packageId,
        app.featured ? 1 : 0,
        app.published ? 1 : 0,
        app.downloadAvailable ? 1 : 0,
        app.offlineCapable ? 1 : 0,
        app.accentTone,
        app.previewKind,
        nextOrder,
        now,
        now
      ),
  ];

  for (const rel of app.releases) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO releases (
            id, app_id, version, release_date, file_size, min_android, sha256,
            apk_url, stored_apk_filename, notes, is_current, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          rel.id,
          app.id,
          rel.version,
          rel.releaseDate,
          rel.fileSize || null,
          rel.minAndroid || null,
          rel.sha256 || null,
          rel.apkUrl || null,
          rel.storedApkFilename || null,
          rel.notes,
          rel.isCurrent ? 1 : 0,
          now
        )
    );
  }

  // Backfill stored_apks link when an APK was uploaded in Add New App before saving.
  if (app.storedApkFilename) {
    stmts.push(
      db
        .prepare(`UPDATE stored_apks SET app_id = ?, app_name = ? WHERE filename = ?`)
        .bind(app.id, app.name, app.storedApkFilename)
    );
  }

  await db.batch(stmts);
  return app;
}

export async function updateApp(db: D1Database, app: AppRecord): Promise<AppRecord> {
  await db
    .prepare(
      `UPDATE apps SET
        name = ?, tagline = ?, category = ?, short_description = ?, full_description = ?,
        icon_url = ?, screenshots_json = ?, features_json = ?, languages_json = ?,
        technologies_json = ?, backend_architecture = ?, release_status = ?, version = ?,
        last_updated = ?, min_android = ?, apk_size = ?, apk_url = ?, stored_apk_filename = ?,
        sha256 = ?, play_store_url = ?, package_id = ?, featured = ?, published = ?,
        download_available = ?, offline_capable = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(
      app.name,
      app.tagline,
      app.category,
      app.shortDescription,
      app.fullDescription,
      app.iconUrl,
      JSON.stringify(app.screenshots),
      JSON.stringify(app.features),
      JSON.stringify(app.languages),
      JSON.stringify(app.technologies),
      app.backendArchitecture,
      app.releaseStatus,
      app.version,
      app.lastUpdated,
      app.minAndroid,
      app.apkSize,
      app.apkUrl,
      app.storedApkFilename || null,
      app.sha256,
      app.playStoreUrl,
      app.packageId,
      app.featured ? 1 : 0,
      app.published ? 1 : 0,
      app.downloadAvailable ? 1 : 0,
      app.offlineCapable ? 1 : 0,
      new Date().toISOString(),
      app.id
    )
    .run();
  return app;
}

export async function deleteApp(db: D1Database, appId: string): Promise<{ deleted: boolean; apkFilenames: string[] }> {
  const existing = await db.prepare(`SELECT id, stored_apk_filename FROM apps WHERE id = ?`).bind(appId).first<{
    id: string;
    stored_apk_filename: string | null;
  }>();
  if (!existing) return { deleted: false, apkFilenames: [] };

  const apkRows = await db
    .prepare(`SELECT filename FROM stored_apks WHERE app_id = ?`)
    .bind(appId)
    .all<{ filename: string }>();
  const relRows = await db
    .prepare(`SELECT stored_apk_filename FROM releases WHERE app_id = ? AND stored_apk_filename IS NOT NULL`)
    .bind(appId)
    .all<{ stored_apk_filename: string }>();

  const filenames = new Set<string>();
  if (existing.stored_apk_filename) filenames.add(existing.stored_apk_filename);
  for (const r of apkRows.results || []) filenames.add(r.filename);
  for (const r of relRows.results || []) filenames.add(r.stored_apk_filename);

  await db.batch([
    db.prepare(`DELETE FROM releases WHERE app_id = ?`).bind(appId),
    db.prepare(`DELETE FROM stored_apks WHERE app_id = ?`).bind(appId),
    db.prepare(`DELETE FROM apps WHERE id = ?`).bind(appId),
  ]);

  return { deleted: true, apkFilenames: Array.from(filenames) };
}

export async function addRelease(
  db: D1Database,
  appId: string,
  entry: ReleaseEntry,
  setAsCurrent: boolean,
  updateAppFields: {
    version: string;
    lastUpdated: string;
    apkSize?: string;
    minAndroid?: string;
    sha256?: string;
    apkUrl?: string;
    storedApkFilename?: string;
    downloadAvailable?: boolean;
    releaseStatus?: AppRecord['releaseStatus'];
  }
): Promise<AppRecord | null> {
  const now = new Date().toISOString();
  const stmts: D1PreparedStatement[] = [];
  if (setAsCurrent) {
    stmts.push(db.prepare(`UPDATE releases SET is_current = 0 WHERE app_id = ?`).bind(appId));
  }
  stmts.push(
    db
      .prepare(
        `INSERT INTO releases (
          id, app_id, version, release_date, file_size, min_android, sha256,
          apk_url, stored_apk_filename, notes, is_current, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        entry.id,
        appId,
        entry.version,
        entry.releaseDate,
        entry.fileSize || null,
        entry.minAndroid || null,
        entry.sha256 || null,
        entry.apkUrl || null,
        entry.storedApkFilename || null,
        entry.notes,
        setAsCurrent ? 1 : 0,
        now
      )
  );
  if (setAsCurrent) {
    const app = await getAppById(db, appId);
    if (app) {
      stmts.push(
        db
          .prepare(
            `UPDATE apps SET
              version = ?, last_updated = ?, apk_size = ?, min_android = ?, sha256 = ?,
              apk_url = ?, stored_apk_filename = ?, download_available = ?, release_status = ?, updated_at = ?
             WHERE id = ?`
          )
          .bind(
            updateAppFields.version,
            updateAppFields.lastUpdated,
            updateAppFields.apkSize ?? app.apkSize,
            updateAppFields.minAndroid ?? app.minAndroid,
            updateAppFields.sha256 ?? app.sha256,
            updateAppFields.apkUrl ?? app.apkUrl,
            updateAppFields.storedApkFilename ?? app.storedApkFilename ?? null,
            updateAppFields.downloadAvailable !== undefined
              ? updateAppFields.downloadAvailable ? 1 : 0
              : app.downloadAvailable ? 1 : 0,
            updateAppFields.releaseStatus ?? app.releaseStatus,
            now,
            appId
          )
      );
    }
  }
  await db.batch(stmts);
  return getAppById(db, appId);
}

export async function activateRelease(
  db: D1Database,
  appId: string,
  releaseId: string
): Promise<AppRecord | null> {
  const app = await getAppById(db, appId);
  if (!app) return null;
  const target = app.releases.find((r) => r.id === releaseId);
  if (!target) return null;
  const now = new Date().toISOString();

  await db.batch([
    db.prepare(`UPDATE releases SET is_current = 0 WHERE app_id = ?`).bind(appId),
    db.prepare(`UPDATE releases SET is_current = 1 WHERE id = ? AND app_id = ?`).bind(releaseId, appId),
    db
      .prepare(
        `UPDATE apps SET
          version = ?, last_updated = ?, apk_size = ?, min_android = ?,
          sha256 = ?, apk_url = ?, stored_apk_filename = ?, updated_at = ?
         WHERE id = ?`
      )
      .bind(
        target.version,
        target.releaseDate,
        target.fileSize || app.apkSize,
        target.minAndroid || app.minAndroid,
        target.sha256 || app.sha256,
        target.apkUrl || app.apkUrl,
        target.storedApkFilename || app.storedApkFilename || null,
        now,
        appId
      ),
  ]);

  return getAppById(db, appId);
}

export async function deleteRelease(
  db: D1Database,
  appId: string,
  releaseId: string
): Promise<AppRecord | null> {
  await db.prepare(`DELETE FROM releases WHERE id = ? AND app_id = ?`).bind(releaseId, appId).run();
  return getAppById(db, appId);
}

export async function listStoredApks(db: D1Database): Promise<StoredApkRecord[]> {
  const res = await db.prepare(`SELECT * FROM stored_apks ORDER BY uploaded_at DESC`).all<StoredApkRow>();
  return (res.results || []).map(rowToStoredApk);
}

export async function insertStoredApk(db: D1Database, record: StoredApkRecord): Promise<void> {
  await db
    .prepare(
      `INSERT INTO stored_apks (id, filename, original_name, app_id, app_name, version, byte_size, formatted_size, sha256, uploaded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      record.id,
      record.filename,
      record.originalName,
      record.appId,
      record.appName,
      record.version,
      record.byteSize,
      record.formattedSize,
      record.sha256,
      record.uploadedAt
    )
    .run();
}

export async function deleteStoredApk(
  db: D1Database,
  apkId: string
): Promise<{ deleted: boolean; filename: string | null }> {
  const row = await db
    .prepare(`SELECT filename FROM stored_apks WHERE id = ?`)
    .bind(apkId)
    .first<{ filename: string }>();
  if (!row) return { deleted: false, filename: null };

  await db.batch([
    db
      .prepare(
        `UPDATE apps SET stored_apk_filename = NULL, apk_url = '', download_available = 0 WHERE stored_apk_filename = ?`
      )
      .bind(row.filename),
    db
      .prepare(`UPDATE releases SET stored_apk_filename = NULL, apk_url = NULL WHERE stored_apk_filename = ?`)
      .bind(row.filename),
    db.prepare(`DELETE FROM stored_apks WHERE id = ?`).bind(apkId),
  ]);

  return { deleted: true, filename: row.filename };
}

export async function incrementDownloadCount(db: D1Database, appId: string): Promise<void> {
  await db.prepare(`UPDATE apps SET download_count = download_count + 1 WHERE id = ?`).bind(appId).run();
}

export async function listEnquiries(db: D1Database): Promise<EnquiryRecord[]> {
  const res = await db.prepare(`SELECT * FROM enquiries ORDER BY created_at DESC`).all<EnquiryRow>();
  return (res.results || []).map(rowToEnquiry);
}

export async function insertEnquiry(db: D1Database, record: EnquiryRecord): Promise<void> {
  await db
    .prepare(
      `INSERT INTO enquiries (id, name, email, project_type, message, privacy_consent, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      record.id,
      record.name,
      record.email,
      record.projectType,
      record.message,
      record.privacyConsent ? 1 : 0,
      record.status,
      record.createdAt
    )
    .run();
}

export async function updateEnquiryStatus(
  db: D1Database,
  id: string,
  status: EnquiryStatus
): Promise<EnquiryRecord | null> {
  const res = await db
    .prepare(`UPDATE enquiries SET status = ? WHERE id = ?`)
    .bind(status, id)
    .run();
  if (!res.meta.changes) return null;
  const row = await db.prepare(`SELECT * FROM enquiries WHERE id = ?`).bind(id).first<EnquiryRow>();
  return row ? rowToEnquiry(row) : null;
}

export async function listAabBackups(db: D1Database): Promise<AabBackupRecord[]> {
  const res = await db
    .prepare(`SELECT * FROM aab_backups ORDER BY uploaded_at DESC`)
    .all<AabBackupRow>();
  return (res.results || []).map(rowToAabBackup);
}

export async function getAabBackupById(
  db: D1Database,
  id: string
): Promise<AabBackupRecord | null> {
  const row = await db
    .prepare(`SELECT * FROM aab_backups WHERE id = ?`)
    .bind(id)
    .first<AabBackupRow>();
  return row ? rowToAabBackup(row) : null;
}

export async function insertAabBackup(
  db: D1Database,
  record: AabBackupRecord
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO aab_backups (
        id, app_id, app_name, package_id, version_name, version_code,
        original_filename, r2_object_key, byte_size, formatted_size, sha256,
        signed_verified, bundle_verified, notes, uploaded_by, uploaded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      record.id,
      record.appId,
      record.appName,
      record.packageId,
      record.versionName,
      record.versionCode,
      record.originalFilename,
      record.r2ObjectKey,
      record.byteSize,
      record.formattedSize,
      record.sha256,
      record.signedVerified ? 1 : 0,
      record.bundleVerified ? 1 : 0,
      record.notes,
      record.uploadedBy,
      record.uploadedAt
    )
    .run();
}

export async function deleteAabBackup(
  db: D1Database,
  id: string
): Promise<{ deleted: boolean; r2ObjectKey: string | null }> {
  const row = await db
    .prepare(`SELECT r2_object_key FROM aab_backups WHERE id = ?`)
    .bind(id)
    .first<{ r2_object_key: string }>();
  if (!row) return { deleted: false, r2ObjectKey: null };
  await db.prepare(`DELETE FROM aab_backups WHERE id = ?`).bind(id).run();
  return { deleted: true, r2ObjectKey: row.r2_object_key };
}

export async function createAabUploadSession(
  db: D1Database,
  session: AabUploadSession
): Promise<void> {
  await db.batch([
    db.prepare(`DELETE FROM aab_upload_sessions WHERE expires_at < ?`).bind(Date.now()),
    db
      .prepare(
        `INSERT INTO aab_upload_sessions (
          id, r2_upload_id, r2_object_key, original_filename, app_id, app_name,
          package_id, version_name, version_code, notes, total_bytes, parts_json,
          uploaded_by, created_at, expires_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        session.id,
        session.r2UploadId,
        session.r2ObjectKey,
        session.originalFilename,
        session.appId,
        session.appName,
        session.packageId,
        session.versionName,
        session.versionCode,
        session.notes,
        session.totalBytes,
        JSON.stringify(session.parts),
        session.uploadedBy,
        session.createdAt,
        session.expiresAt
      ),
  ]);
}

export async function getAabUploadSession(
  db: D1Database,
  id: string
): Promise<AabUploadSession | null> {
  const row = await db
    .prepare(`SELECT * FROM aab_upload_sessions WHERE id = ?`)
    .bind(id)
    .first<AabUploadSessionRow>();
  return row ? rowToAabUploadSession(row) : null;
}

export async function updateAabUploadSessionParts(
  db: D1Database,
  id: string,
  parts: AabUploadPart[]
): Promise<void> {
  await db
    .prepare(`UPDATE aab_upload_sessions SET parts_json = ? WHERE id = ?`)
    .bind(JSON.stringify(parts), id)
    .run();
}

export async function deleteAabUploadSession(db: D1Database, id: string): Promise<void> {
  await db.prepare(`DELETE FROM aab_upload_sessions WHERE id = ?`).bind(id).run();
}

