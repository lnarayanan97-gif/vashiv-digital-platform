-- Vashiv Digital Cloudflare D1 Schema (Migration 0001)
-- Run locally:  npx wrangler d1 migrations apply vashiv-digital-db --local
-- Run remotely: npx wrangler d1 migrations apply vashiv-digital-db --remote

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  site_title TEXT NOT NULL DEFAULT 'Vashiv Digital',
  tagline TEXT NOT NULL DEFAULT 'Technology. Apps. Innovation.',
  publisher_name TEXT NOT NULL DEFAULT 'Lakshmi Narayanan .N',
  contact_email TEXT NOT NULL DEFAULT '',
  whatsapp_number TEXT NOT NULL DEFAULT '',
  social_github TEXT NOT NULL DEFAULT '',
  social_linkedin TEXT NOT NULL DEFAULT '',
  social_x TEXT NOT NULL DEFAULT '',
  social_youtube TEXT NOT NULL DEFAULT '',
  global_notice TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS apps (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL,
  category TEXT NOT NULL,
  short_description TEXT NOT NULL,
  full_description TEXT NOT NULL,
  icon_url TEXT NOT NULL DEFAULT '',
  screenshots_json TEXT NOT NULL DEFAULT '[]',
  features_json TEXT NOT NULL DEFAULT '[]',
  languages_json TEXT NOT NULL DEFAULT '["English"]',
  technologies_json TEXT NOT NULL DEFAULT '[]',
  backend_architecture TEXT NOT NULL DEFAULT '',
  release_status TEXT NOT NULL DEFAULT 'Coming Soon',
  version TEXT NOT NULL DEFAULT 'Not yet released',
  last_updated TEXT NOT NULL DEFAULT 'Not yet published',
  min_android TEXT NOT NULL DEFAULT 'To be announced',
  apk_size TEXT NOT NULL DEFAULT 'Not yet packaged',
  apk_url TEXT NOT NULL DEFAULT '',
  stored_apk_filename TEXT,
  sha256 TEXT NOT NULL DEFAULT '',
  play_store_url TEXT NOT NULL DEFAULT '',
  package_id TEXT NOT NULL DEFAULT '',
  featured INTEGER NOT NULL DEFAULT 0,
  published INTEGER NOT NULL DEFAULT 1,
  download_available INTEGER NOT NULL DEFAULT 0,
  offline_capable INTEGER NOT NULL DEFAULT 0,
  accent_tone TEXT NOT NULL DEFAULT 'emerald',
  preview_kind TEXT NOT NULL DEFAULT 'generic',
  download_count INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_apps_slug ON apps(slug);
CREATE INDEX IF NOT EXISTS idx_apps_published_sort ON apps(published, sort_order);

CREATE TABLE IF NOT EXISTS releases (
  id TEXT PRIMARY KEY,
  app_id TEXT NOT NULL,
  version TEXT NOT NULL,
  release_date TEXT NOT NULL,
  file_size TEXT,
  min_android TEXT,
  sha256 TEXT,
  apk_url TEXT,
  stored_apk_filename TEXT,
  notes TEXT NOT NULL,
  is_current INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (app_id) REFERENCES apps(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_releases_app_id ON releases(app_id, created_at DESC);

CREATE TABLE IF NOT EXISTS stored_apks (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL,
  app_id TEXT,
  app_name TEXT,
  version TEXT NOT NULL,
  byte_size INTEGER NOT NULL,
  formatted_size TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  uploaded_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_stored_apks_app_id ON stored_apks(app_id);

CREATE TABLE IF NOT EXISTS enquiries (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  project_type TEXT NOT NULL,
  message TEXT NOT NULL,
  privacy_consent INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'New',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_enquiries_status_created ON enquiries(status, created_at DESC);

CREATE TABLE IF NOT EXISTS revoked_tokens (
  jti TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_revoked_tokens_expires ON revoked_tokens(expires_at);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);

-- Default website settings row
INSERT OR IGNORE INTO settings (
  id, site_title, tagline, publisher_name, contact_email, whatsapp_number,
  social_github, social_linkedin, social_x, social_youtube, global_notice, updated_at
) VALUES (
  1, 'Vashiv Digital', 'Technology. Apps. Innovation.', 'Lakshmi Narayanan .N',
  '', '', '', '', '', '', '', '2026-01-01T00:00:00.000Z'
);

-- Initial verified pre-release catalog (no fabricated Play links, APKs, or hashes)
INSERT OR IGNORE INTO apps (
  id, slug, name, tagline, category, short_description, full_description,
  icon_url, screenshots_json, features_json, languages_json, technologies_json,
  backend_architecture, release_status, version, last_updated, min_android,
  apk_size, apk_url, stored_apk_filename, sha256, play_store_url, package_id,
  featured, published, download_available, offline_capable, accent_tone, preview_kind,
  download_count, sort_order, created_at, updated_at
) VALUES
(
  'app-family-ledger',
  'family-ledger',
  'Family Ledger',
  'Structured household finance management built for Indian families.',
  'Personal Finance',
  'A family finance management application designed for Indian households to organize income, daily spending, member-wise expenses, and savings in INR.',
  'Family Ledger brings everyday household accounting into a single structured workspace tailored for Indian families. Instead of juggling spreadsheets or disconnected expense notes, households can track shared and individual member expenses, plan monthly budgets, monitor recurring savings goals, and review clear INR financial summaries.',
  '/src/assets/images/icon_family_ledger_1798652680885.jpg',
  '[]',
  '["Income tracking across household sources","Daily expense management with clear categorization","Monthly budgeting with spending visibility","Family member-wise expense tracking","Savings goal monitoring","Structured financial reports","Native INR currency formatting and support"]',
  '["English"]',
  '["Kotlin","Jetpack Compose","Android","SQLite / Room Database"]',
  'Designed with an independent local-first Android storage architecture using Room / SQLite so household records stay responsive and structured on device.',
  'In Development',
  'Not yet released',
  'Not yet published',
  'To be announced',
  'Not yet packaged',
  '',
  NULL,
  '',
  '',
  '',
  1, 1, 0, 1, 'emerald', 'family-ledger', 0, 1,
  '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'
),
(
  'app-vayora',
  'vayora',
  'Vayora',
  'Bilingual Tamil Nadu tourism and smart trip planning across 38 districts.',
  'Tourism & Travel Technology',
  'A bilingual Tamil Nadu tourism application covering all 38 districts with offline travel information, smart trip planning, interactive maps, and INR budgeting.',
  'Vayora is a dedicated tourism technology platform created to make discovering and planning travel across Tamil Nadu clear and reliable. Designed for both Tamil and English readers, it combines 38-district destination information, offline travel access, interactive maps, an INR budget calculator, travel directories, emergency assistance details, and a personal travel diary.',
  '/src/assets/images/icon_vayora_1798652705192.jpg',
  '[]',
  '["Coverage across all 38 Tamil Nadu districts","Bilingual Tamil and English interface","Offline-ready travel information access","Interactive destination maps","Smart multi-day trip planning","INR travel budget calculator","Curated travel directories","Emergency assistance reference details","Personal travel diary"]',
  '["Tamil","English"]',
  '["Kotlin","Jetpack Compose","Android","Cloudflare Workers","Cloudflare D1","Cloudflare R2","SQLite / Room Database","REST APIs"]',
  'Independent edge architecture built to remain compatible with Cloudflare Workers, Cloudflare D1 relational storage, and Cloudflare R2 object storage alongside on-device offline caching.',
  'In Development',
  'Not yet released',
  'Not yet published',
  'To be announced',
  'Not yet packaged',
  '',
  NULL,
  '',
  '',
  '',
  1, 1, 0, 1, 'teal', 'vayora', 0, 2,
  '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'
),
(
  'app-explore-tenkasi',
  'explore-tenkasi',
  'Explore Tenkasi',
  'Offline-friendly bilingual guide to Tenkasi destinations and local discovery.',
  'Tourism & Local Discovery',
  'An offline-friendly bilingual tourism and local discovery application focused on destinations, place directories, maps, and trip planning across Tenkasi.',
  'Explore Tenkasi delivers practical, locally organized destination guidance for visitors and residents exploring the Tenkasi region. With bilingual Tamil and English support and offline-friendly information access, travellers can browse destinations, consult local place directories, navigate via maps, and organize simple day itineraries even when mobile connectivity drops near hill or forest areas.',
  '/src/assets/images/icon_explore_tenkasi_1798652692553.jpg',
  '[]',
  '["Local tourism destinations guide","Structured places directory","Maps integration for local discovery","Practical travel planner","Bilingual Tamil and English interface","Offline-friendly destination information"]',
  '["Tamil","English"]',
  '["Kotlin","Jetpack Compose","Android","SQLite / Room Database"]',
  'Focused on lightweight, offline-friendly Android data delivery so essential regional discovery details remain accessible in low-network areas.',
  'Testing',
  'Not yet released',
  'Not yet published',
  'To be announced',
  'Not yet packaged',
  '',
  NULL,
  '',
  '',
  '',
  1, 1, 0, 1, 'forest', 'explore-tenkasi', 0, 3,
  '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'
),
(
  'app-skill-bridge',
  'skill-bridge',
  'Skill Bridge',
  'Practical career preparation, resume tools, and job discovery in one platform.',
  'Education & Career Development',
  'A career development platform designed to help users build professional resumes, prepare for interviews, take assessments, and explore domestic and Gulf career opportunities.',
  'Skill Bridge connects learning, preparation, and job readiness in a focused career development experience. Job seekers and students can assemble structured resumes with PDF export, practice with interview preparation resources, learn through the academy module, check readiness with assessments, and explore relevant job opportunities including Gulf careers.',
  '/src/assets/images/icon_skill_bridge_1798652682181.jpg',
  '[]',
  '["Guided Resume Builder","Clean PDF Resume Export","Interview Preparation modules","Structured Academy learning section","Skill Assessments","Job Opportunities discovery","Dedicated Gulf Careers listings"]',
  '["English"]',
  '["React","TypeScript","Node.js","REST APIs","Android"]',
  'Modular API-backed career platform architecture separating document export, learning modules, and opportunity feeds cleanly for independent scaling.',
  'In Development',
  'Not yet released',
  'Not yet published',
  'To be announced',
  'Not yet packaged',
  '',
  NULL,
  '',
  '',
  '',
  1, 1, 0, 0, 'slate', 'skill-bridge', 0, 4,
  '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'
),
(
  'app-namma-ooru',
  'namma-ooru',
  'Namma Ooru',
  'Bilingual local community and information platform.',
  'Community & Local Services',
  'A bilingual local community and information platform designed to keep neighbourhood updates and local service references accessible and clear.',
  'Namma Ooru is an early-stage bilingual community and local information platform currently under active product planning and development at Vashiv Digital. Only verified, implemented modules will be published to this page as development milestones are completed.',
  '/src/assets/images/icon_namma_ooru_1798652683544.jpg',
  '[]',
  '["Bilingual Tamil and English foundation","Local community information architecture (in development)"]',
  '["Tamil","English"]',
  '["Kotlin","Jetpack Compose","Android"]',
  'Independent community platform architecture in active design. Final API and storage bindings will be documented upon release readiness.',
  'Coming Soon',
  'Not yet released',
  'Not yet published',
  'To be announced',
  'Not yet packaged',
  '',
  NULL,
  '',
  '',
  '',
  0, 1, 0, 0, 'ocean', 'namma-ooru', 0, 5,
  '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'
);
