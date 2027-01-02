-- Vashiv Digital Cloudflare D1 Schema (Migration 0002 — Private AAB Backup Vault)
-- Run locally:  npx wrangler d1 migrations apply vashiv-digital-db --local
-- Run remotely: npx wrangler d1 migrations apply vashiv-digital-db --remote
--
-- IMPORTANT: Does NOT modify existing 0001_init.sql tables.
-- AAB binaries are stored privately in the existing R2_APKS bucket under the
-- "aab-vault/<uuid>.aab" prefix and served ONLY via authenticated /api/admin/aab-vault/* routes.

CREATE TABLE IF NOT EXISTS aab_backups (
  id TEXT PRIMARY KEY,
  app_id TEXT,
  app_name TEXT NOT NULL,
  package_id TEXT NOT NULL,
  version_name TEXT NOT NULL,
  version_code INTEGER NOT NULL,
  original_filename TEXT NOT NULL,
  r2_object_key TEXT NOT NULL UNIQUE,
  byte_size INTEGER NOT NULL,
  formatted_size TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  signed_verified INTEGER NOT NULL DEFAULT 1,
  bundle_verified INTEGER NOT NULL DEFAULT 1,
  notes TEXT NOT NULL DEFAULT '',
  uploaded_by TEXT NOT NULL,
  uploaded_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_aab_backups_package_ver ON aab_backups(package_id, version_code DESC);
CREATE INDEX IF NOT EXISTS idx_aab_backups_uploaded_at ON aab_backups(uploaded_at DESC);

CREATE TABLE IF NOT EXISTS aab_upload_sessions (
  id TEXT PRIMARY KEY,
  r2_upload_id TEXT NOT NULL,
  r2_object_key TEXT NOT NULL UNIQUE,
  original_filename TEXT NOT NULL,
  app_id TEXT,
  app_name TEXT NOT NULL,
  package_id TEXT NOT NULL,
  version_name TEXT NOT NULL,
  version_code INTEGER NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  total_bytes INTEGER NOT NULL,
  parts_json TEXT NOT NULL DEFAULT '[]',
  uploaded_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_aab_upload_sessions_expires ON aab_upload_sessions(expires_at);
