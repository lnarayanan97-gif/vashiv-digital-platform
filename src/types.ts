export type ReleaseStatus =
  | 'Coming Soon'
  | 'In Development'
  | 'Testing'
  | 'Available on Google Play'
  | 'Official APK Available';

export interface ReleaseEntry {
  id: string;
  version: string;
  releaseDate: string;
  fileSize?: string;
  minAndroid?: string;
  sha256?: string;
  apkUrl?: string;
  storedApkFilename?: string;
  notes: string;
  isCurrent: boolean;
}

export interface StoredApkRecord {
  id: string;
  filename: string; // UUID.apk stored inside data/apks/
  originalName: string;
  appId: string | null;
  appName: string | null;
  version: string;
  byteSize: number;
  formattedSize: string;
  sha256: string;
  uploadedAt: string;
}

export interface AabBackupRecord {
  id: string;
  appId: string | null;
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  originalFilename: string;
  r2ObjectKey: string; // Private key: aab-vault/<uuid>.aab (never publicly exposed)
  byteSize: number;
  formattedSize: string;
  sha256: string;
  signedVerified: boolean;
  bundleVerified: boolean;
  notes: string;
  uploadedBy: string;
  uploadedAt: string;
}


export interface WebsiteSettings {
  siteTitle: string;
  tagline: string;
  publisherName: string;
  contactEmail: string;
  whatsappNumber: string;
  socialGithub: string;
  socialLinkedin: string;
  socialX: string;
  socialYoutube: string;
  globalNotice: string;
}

export interface AppRecord {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  category: string;
  shortDescription: string;
  fullDescription: string;
  iconUrl: string;
  screenshots: string[];
  features: string[];
  languages: string[];
  technologies: string[];
  backendArchitecture: string;
  releaseStatus: ReleaseStatus;
  version: string;
  lastUpdated: string;
  minAndroid: string;
  apkSize: string;
  apkUrl: string;
  storedApkFilename?: string;
  sha256: string;
  playStoreUrl: string;
  packageId: string;
  featured: boolean;
  published: boolean;
  downloadAvailable: boolean;
  offlineCapable: boolean;
  accentTone: 'emerald' | 'teal' | 'forest' | 'slate' | 'ocean';
  releases: ReleaseEntry[];
  previewKind: 'family-ledger' | 'vayora' | 'explore-tenkasi' | 'skill-bridge' | 'namma-ooru' | 'generic';
  downloadCount: number;
}

export type EnquiryStatus = 'New' | 'Reviewed' | 'Replied' | 'Archived';

export interface EnquiryRecord {
  id: string;
  name: string;
  email: string;
  projectType: string;
  message: string;
  privacyConsent: boolean;
  status: EnquiryStatus;
  createdAt: string;
}

export interface PublicConfig {
  appUrl: string;
  siteTitle?: string;
  tagline?: string;
  publisherName?: string;
  globalNotice?: string;
  contactEmail: string | null;
  whatsappNumber: string | null;
  social: {
    github: string | null;
    linkedin: string | null;
    x: string | null;
    youtube: string | null;
  };
}

export interface AdminAuthState {
  configured: boolean;
  envOverride: boolean;
  envEmailRequired: boolean;
  authenticated: boolean;
  adminEmail: string | null;
}

export interface ServiceItem {
  number: string;
  slug: string;
  title: string;
  summary: string;
  deliverables: string[];
  idealFor: string;
}

export interface ProjectShowcaseItem {
  slug: string;
  title: string;
  category: string;
  description: string;
  technologies: string[];
  status: ReleaseStatus | 'Architecture Ready' | 'Internal Product';
  appSlug?: string;
  iconUrl?: string;
  highlights: string[];
}
