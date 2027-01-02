import type { AppRecord, EnquiryStatus, ReleaseStatus } from '../src/types.ts';

export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  R2_APKS: R2Bucket;
  R2_ASSETS: R2Bucket;

  // Optional runtime variables / secrets (set in Cloudflare Dashboard -> Secrets)
  APP_URL?: string;
  ADMIN_EMAIL?: string;
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
  CONTACT_EMAIL?: string;
  WHATSAPP_NUMBER?: string;
  SOCIAL_GITHUB?: string;
  SOCIAL_LINKEDIN?: string;
  SOCIAL_X?: string;
  SOCIAL_YOUTUBE?: string;
}

export const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
// Cloudflare Workers Free plan limits single HTTP request bodies to 100 MB (Pro/Business higher).
export const MAX_APK_BYTES = 100 * 1024 * 1024;
export const MAX_SINGLE_AAB_BYTES = 95 * 1024 * 1024;
export const MAX_AAB_BYTES = 250 * 1024 * 1024;
export const MAX_AAB_PART_BYTES = 50 * 1024 * 1024;
export const AAB_VAULT_PREFIX = 'aab-vault/';
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const R2_MULTIPART_THRESHOLD_BYTES = 5 * 1024 * 1024;
export const R2_PART_SIZE_BYTES = 5 * 1024 * 1024;

export const VALID_STATUSES: ReleaseStatus[] = [
  'Coming Soon',
  'In Development',
  'Testing',
  'Available on Google Play',
  'Official APK Available',
];

export const VALID_ENQUIRY_STATUSES: EnquiryStatus[] = ['New', 'Reviewed', 'Replied', 'Archived'];

export const VALID_ACCENTS: AppRecord['accentTone'][] = ['emerald', 'teal', 'forest', 'slate', 'ocean'];

export const VALID_PREVIEWS: AppRecord['previewKind'][] = [
  'family-ledger',
  'vayora',
  'explore-tenkasi',
  'skill-bridge',
  'namma-ooru',
  'generic',
];

export const DEFAULT_SETTINGS = {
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
