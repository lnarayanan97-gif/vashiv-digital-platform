import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  AAB_TMP_DIR,
  AAB_VAULT_DIR,
  APKS_DIR,
  formatBytes,
  getAllApps,
  getAppById,
  getAppBySlug,
  getPublicApps,
  isSafeMediaOrLinkUrl,
  isValidSha256,
  isValidSlug,
  isValidStoredApkFilename,
  readStore,
  UPLOADS_DIR,
  writeStore,
} from './server/store.ts';
import {
  buildSafeAabDownloadFilename,
  inspectAabTail,
  isValidAabLocalFilename,
  isValidAabObjectKey,
  isValidAndroidPackageId,
  isValidUuid,
  isValidVersionName,
  parseVersionCode,
  sanitizeOriginalAabFilename,
  validateAabInspection,
} from './server/aabValidation.ts';
import type {
  AabBackupRecord,
  AppRecord,
  EnquiryRecord,
  EnquiryStatus,
  ReleaseEntry,
  ReleaseStatus,
  StoredApkRecord,
  WebsiteSettings,
} from './src/types.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const MAX_APK_BYTES = 150 * 1024 * 1024; // 150 MB
const MAX_AAB_BYTES = 250 * 1024 * 1024; // 250 MB
const MAX_SINGLE_AAB_BYTES = 95 * 1024 * 1024; // Matches Worker single-request ceiling
const MAX_AAB_PART_BYTES = 50 * 1024 * 1024;
const AAB_PART_SIZE_BYTES = 5 * 1024 * 1024;
const AAB_TAIL_WINDOW_MAX = 2 * 1024 * 1024;

interface LocalAabUploadSession {
  id: string;
  filename: string;
  r2ObjectKey: string;
  originalFilename: string;
  appId: string | null;
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  notes: string;
  totalBytes: number;
  parts: Map<number, { byteSize: number; path: string }>;
  uploadedBy: string;
  createdAt: string;
  expiresAt: number;
}
const localAabSessions = new Map<string, LocalAabUploadSession>();

// Ephemeral CSPRNG fallback when SESSION_SECRET is not provided in environment.
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const revokedTokens = new Set<string>();

// Simple in-memory rate limiter for auth and enquiry submission routes.
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordScrypt(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeStringMatch(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getEnvAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

function getEnvAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || process.env.ADMIN_USERNAME || '').trim().toLowerCase();
}

function issueAdminToken(email: string): string {
  const jti = crypto.randomUUID();
  const exp = Date.now() + TOKEN_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ sub: 'admin', email, jti, exp }), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `v1.${payload}.${sig}`;
}

function verifyAdminToken(authHeader: string | undefined): { valid: boolean; jti?: string; email?: string } {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return { valid: false };
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return { valid: false };
  const [, payload, sig] = parts;
  if (!payload || !sig) return { valid: false };

  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false };
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      email?: string;
      jti?: string;
      exp?: number;
    };
    if (decoded.sub !== 'admin' || !decoded.jti || !decoded.exp) return { valid: false };
    if (Date.now() > decoded.exp) return { valid: false };
    if (revokedTokens.has(decoded.jti)) return { valid: false };
    return { valid: true, jti: decoded.jti, email: decoded.email || 'admin' };
  } catch {
    return { valid: false };
  }
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const check = verifyAdminToken(req.headers.authorization);
  if (!check.valid) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  res.locals.adminEmail = check.email || 'admin';
  next();
}

const VALID_STATUSES: ReleaseStatus[] = [
  'Coming Soon',
  'In Development',
  'Testing',
  'Available on Google Play',
  'Official APK Available',
];

const VALID_ENQUIRY_STATUSES: EnquiryStatus[] = ['New', 'Reviewed', 'Replied', 'Archived'];
const VALID_ACCENTS: AppRecord['accentTone'][] = ['emerald', 'teal', 'forest', 'slate', 'ocean'];
const VALID_PREVIEWS: AppRecord['previewKind'][] = [
  'family-ledger',
  'vayora',
  'explore-tenkasi',
  'skill-bridge',
  'namma-ooru',
  'generic',
];

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function cleanStringArray(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function sanitizeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getBaseUrl(req: Request): string {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && envUrl.startsWith('http') && !envUrl.includes('MY_APP_URL')) {
    return envUrl;
  }
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0] || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0] || req.headers.host || 'www.vashivdigital.online';
  return `${proto}://${host}`;
}

function detectImageType(buffer: Buffer): { ext: string; mime: string } | null {
  if (buffer.length < 12) return null;
  if (
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
    buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) {
    return { ext: '.png', mime: 'image/png' };
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { ext: '.webp', mime: 'image/webp' };
  }
  return null;
}

function isZipHeader(buf: Buffer): boolean {
  // Android APKs are signed ZIP archives starting with PK\x03\x04
  return buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
}

function headerValue(req: Request, key: string): string {
  const val = req.headers[key.toLowerCase()];
  if (Array.isArray(val)) return (val[0] || '').trim();
  return typeof val === 'string' ? val.trim() : '';
}

function decodeHeaderText(raw: string, maxLen: number): string {
  try {
    return decodeURIComponent(raw).trim().slice(0, maxLen);
  } catch {
    return raw.trim().slice(0, maxLen);
  }
}

function appendTailBuffer(current: Buffer, chunk: Buffer, maxLen: number): Buffer {
  if (chunk.length >= maxLen) {
    return Buffer.from(chunk.subarray(chunk.length - maxLen));
  }
  const combined = Buffer.concat([current, chunk]);
  if (combined.length <= maxLen) return Buffer.from(combined);
  return Buffer.from(combined.subarray(combined.length - maxLen));
}

function verifyLocalAabFile(filePath: string): {
  ok: true;
  byteSize: number;
  sha256: string;
  signedVerified: boolean;
  bundleVerified: boolean;
} | { ok: false; status: number; error: string } {
  const stat = fs.statSync(filePath);
  if (stat.size < 64 || stat.size > MAX_AAB_BYTES) {
    return {
      ok: false,
      status: stat.size > MAX_AAB_BYTES ? 413 : 400,
      error: stat.size > MAX_AAB_BYTES ? 'AAB file exceeds the 250 MB vault limit.' : 'Invalid AAB file size.',
    };
  }
  const fd = fs.openSync(filePath, 'r');
  let firstBuf: Buffer;
  let tailBuf: Buffer;
  try {
    firstBuf = Buffer.alloc(4);
    fs.readSync(fd, firstBuf, 0, 4, 0);
    const tailLen = Math.min(stat.size, AAB_TAIL_WINDOW_MAX);
    tailBuf = Buffer.alloc(tailLen);
    fs.readSync(fd, tailBuf, 0, tailLen, stat.size - tailLen);
  } finally {
    fs.closeSync(fd);
  }
  if (!isZipHeader(firstBuf)) {
    return {
      ok: false,
      status: 400,
      error: 'Invalid AAB file. The file must be a valid ZIP-based Android App Bundle archive.',
    };
  }
  const inspection = inspectAabTail(new Uint8Array(tailBuf));
  if (!inspection.validZipEocd) {
    return {
      ok: false,
      status: 400,
      error: 'Invalid Android App Bundle archive. Missing valid ZIP End of Central Directory record.',
    };
  }
  if (!inspection.hasBundleConfig || !inspection.hasBaseManifest) {
    return {
      ok: false,
      status: 400,
      error:
        'AAB structure verification failed. A valid Android App Bundle must contain BundleConfig.pb and base/manifest/AndroidManifest.xml.',
    };
  }
  if (!inspection.hasV1Signature) {
    return {
      ok: false,
      status: 400,
      error:
        'Unsigned AAB rejected. Please upload a keystore-signed Android App Bundle containing META-INF signature entries (.SF/.RSA/.DSA/.EC).',
    };
  }
  const hash = crypto.createHash('sha256');
  const fdHash = fs.openSync(filePath, 'r');
  try {
    const chunk = Buffer.alloc(64 * 1024);
    let offset = 0;
    while (offset < stat.size) {
      const read = fs.readSync(fdHash, chunk, 0, chunk.length, offset);
      if (read <= 0) break;
      hash.update(chunk.subarray(0, read));
      offset += read;
    }
  } finally {
    fs.closeSync(fdHash);
  }
  return {
    ok: true,
    byteSize: stat.size,
    sha256: hash.digest('hex'),
    signedVerified: inspection.hasV1Signature,
    bundleVerified: inspection.hasBundleConfig && inspection.hasBaseManifest,
  };
}

function cleanupLocalSessionDir(sessionId: string): void {
  if (!/^aabup-[a-f0-9-]{36}$/i.test(sessionId)) return;
  const dir = path.resolve(AAB_TMP_DIR, sessionId);
  if (dir.startsWith(AAB_TMP_DIR + path.sep) && fs.existsSync(dir)) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup failure
    }
  }
}

async function startServer(): Promise<void> {
  readStore();

  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Streaming binary APK upload route MUST be mounted BEFORE express.json()
  app.post('/api/admin/upload-apk', requireAdmin, (req, res) => {
    const rawOriginal = decodeHeaderText(headerValue(req, 'x-apk-filename') || 'release.apk', 120);
    if (!/\.apk$/i.test(rawOriginal)) {
      res.status(400).json({ error: 'Only Android package (.apk) files are accepted.' });
      return;
    }

    const appId = headerValue(req, 'x-app-id');
    const version = decodeHeaderText(headerValue(req, 'x-apk-version'), 40);
    const minAndroid = decodeHeaderText(headerValue(req, 'x-apk-min-android'), 40);
    const notes = decodeHeaderText(headerValue(req, 'x-apk-notes'), 2000);
    const publishDownload = headerValue(req, 'x-apk-enable-download') === 'true';
    const releaseDate = new Date().toISOString().slice(0, 10);

    const safeFilename = `${crypto.randomUUID()}.apk`;
    const tempPath = path.resolve(APKS_DIR, `${safeFilename}.part`);
    const finalPath = path.resolve(APKS_DIR, safeFilename);
    if (!tempPath.startsWith(APKS_DIR + path.sep) || !finalPath.startsWith(APKS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }

    const hash = crypto.createHash('sha256');
    const out = fs.createWriteStream(tempPath);
    let totalBytes = 0;
    let firstBytes = Buffer.alloc(0);
    let aborted = false;

    const abortWithError = (status: number, message: string) => {
      if (aborted) return;
      aborted = true;
      out.destroy();
      try {
        if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
      } catch {
        // Ignore cleanup failure
      }
      if (!res.headersSent) {
        res.status(status).json({ error: message });
      }
    };

    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_APK_BYTES) {
        abortWithError(413, 'APK file exceeds the 150 MB upload limit.');
        req.destroy();
        return;
      }
      if (firstBytes.length < 4) {
        firstBytes = Buffer.concat([firstBytes, chunk]).subarray(0, 4);
      }
      hash.update(chunk);
      out.write(chunk);
    });

    req.on('error', () => {
      abortWithError(500, 'APK upload stream was interrupted.');
    });

    req.on('end', () => {
      if (aborted) return;
      out.end(() => {
        if (totalBytes < 64 || !isZipHeader(firstBytes)) {
          abortWithError(400, 'Invalid APK archive. The file must be a valid Android ZIP/APK package.');
          return;
        }

        try {
          fs.renameSync(tempPath, finalPath);
        } catch {
          abortWithError(500, 'Failed to finalize APK storage.');
          return;
        }

        const sha256 = hash.digest('hex');
        const formattedSize = formatBytes(totalBytes);
        const store = readStore();
        const linkedApp = appId ? store.apps.find((a) => a.id === appId) : undefined;
        const resolvedVersion = version || (linkedApp && linkedApp.version !== 'Not yet released' ? linkedApp.version : '1.0.0');

        const storedRecord: StoredApkRecord = {
          id: `apk-${crypto.randomUUID()}`,
          filename: safeFilename,
          originalName: rawOriginal.replace(/[^a-zA-Z0-9._-]/g, '_'),
          appId: linkedApp?.id || null,
          appName: linkedApp?.name || null,
          version: resolvedVersion,
          byteSize: totalBytes,
          formattedSize,
          sha256,
          uploadedAt: new Date().toISOString(),
        };

        store.storedApks.unshift(storedRecord);

        let updatedApp: AppRecord | null = null;
        if (linkedApp) {
          const downloadRoute = `/api/downloads/${encodeURIComponent(linkedApp.slug)}/${encodeURIComponent(resolvedVersion)}`;
          linkedApp.releases.forEach((r) => {
            r.isCurrent = false;
          });
          const relEntry: ReleaseEntry = {
            id: `rel-${crypto.randomUUID()}`,
            version: resolvedVersion,
            releaseDate,
            fileSize: formattedSize,
            minAndroid: minAndroid || (linkedApp.minAndroid !== 'To be announced' ? linkedApp.minAndroid : undefined),
            sha256,
            apkUrl: downloadRoute,
            storedApkFilename: safeFilename,
            notes: notes || `Uploaded signed APK package (${formattedSize}).`,
            isCurrent: true,
          };
          linkedApp.releases.unshift(relEntry);
          linkedApp.version = resolvedVersion;
          linkedApp.lastUpdated = releaseDate;
          linkedApp.apkSize = formattedSize;
          if (minAndroid) linkedApp.minAndroid = minAndroid;
          linkedApp.sha256 = sha256;
          linkedApp.storedApkFilename = safeFilename;
          linkedApp.apkUrl = downloadRoute;
          if (publishDownload) {
            linkedApp.downloadAvailable = true;
            if (linkedApp.releaseStatus !== 'Available on Google Play') {
              linkedApp.releaseStatus = 'Official APK Available';
            }
          }
          updatedApp = linkedApp;
        }

        writeStore(store);
        res.status(201).json({
          apk: storedRecord,
          app: updatedApp,
        });
      });
    });
  });

  // Streaming binary AAB Backup Vault upload route MUST be mounted BEFORE express.json()
  app.post('/api/admin/aab-vault', requireAdmin, (req, res) => {
    const rawOriginal = decodeHeaderText(headerValue(req, 'x-aab-filename'), 160);
    if (!rawOriginal || !/\.aab$/i.test(rawOriginal)) {
      res.status(400).json({ error: 'Only signed Android App Bundle (.aab) files are accepted.' });
      return;
    }

    const appName = decodeHeaderText(headerValue(req, 'x-aab-app-name'), 100);
    const packageId = decodeHeaderText(headerValue(req, 'x-aab-package-id'), 150);
    const versionName = decodeHeaderText(headerValue(req, 'x-aab-version-name'), 40);
    const versionCode = parseVersionCode(headerValue(req, 'x-aab-version-code'));
    const appIdRaw = decodeHeaderText(headerValue(req, 'x-aab-app-id'), 80);
    const notes = decodeHeaderText(headerValue(req, 'x-aab-notes'), 2000);
    const adminEmail = typeof res.locals.adminEmail === 'string' ? res.locals.adminEmail : 'admin';

    if (!appName) {
      res.status(400).json({ error: 'Application name is required.' });
      return;
    }
    if (!isValidAndroidPackageId(packageId)) {
      res.status(400).json({ error: 'Provide a valid Android applicationId (e.g. com.vashivdigital.familyledger).' });
      return;
    }
    if (!isValidVersionName(versionName)) {
      res.status(400).json({ error: 'Provide a valid version name (e.g. 1.0 or 1.0.2).' });
      return;
    }
    if (versionCode === null) {
      res.status(400).json({ error: 'Version code must be a positive integer.' });
      return;
    }

    const safeFilename = `${crypto.randomUUID()}.aab`;
    const r2ObjectKey = `aab-vault/${safeFilename}`;
    const safeOriginal = sanitizeOriginalAabFilename(rawOriginal);
    const tempPath = path.resolve(AAB_VAULT_DIR, `${safeFilename}.part`);
    const finalPath = path.resolve(AAB_VAULT_DIR, safeFilename);
    if (!tempPath.startsWith(AAB_VAULT_DIR + path.sep) || !finalPath.startsWith(AAB_VAULT_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }

    const hash = crypto.createHash('sha256');
    const out = fs.createWriteStream(tempPath);
    let totalBytes = 0;
    let firstBytes: Buffer = Buffer.alloc(0);
    let tailBuf: Buffer = Buffer.alloc(0);
    let aborted = false;

    const abortWithError = (status: number, message: string) => {
      if (aborted) return;
      aborted = true;
      out.destroy();
      try {
        if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
      } catch {
        // Ignore cleanup failure
      }
      if (!res.headersSent) {
        res.status(status).json({ error: message });
      }
    };

    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_SINGLE_AAB_BYTES) {
        abortWithError(
          413,
          `Single-request upload exceeds ${Math.round(MAX_SINGLE_AAB_BYTES / (1024 * 1024))} MB. Use chunked multipart upload for larger AAB files.`
        );
        req.destroy();
        return;
      }
      if (firstBytes.length < 4) {
        firstBytes = Buffer.concat([firstBytes, chunk]).subarray(0, 4);
      }
      tailBuf = appendTailBuffer(tailBuf, chunk, AAB_TAIL_WINDOW_MAX);
      hash.update(chunk);
      out.write(chunk);
    });

    req.on('error', () => {
      abortWithError(500, 'AAB upload stream was interrupted.');
    });

    req.on('end', () => {
      if (aborted) return;
      out.end(() => {
        if (totalBytes < 64 || !isZipHeader(firstBytes)) {
          abortWithError(400, 'Invalid AAB file. The file must be a valid ZIP-based Android App Bundle archive.');
          return;
        }
        const inspection = inspectAabTail(new Uint8Array(tailBuf));
        const check = validateAabInspection(inspection);
        if (!check.ok) {
          abortWithError(400, check.error);
          return;
        }

        try {
          fs.renameSync(tempPath, finalPath);
        } catch {
          abortWithError(500, 'Failed to finalize AAB vault storage.');
          return;
        }

        const store = readStore();
        const linkedApp = appIdRaw ? store.apps.find((a) => a.id === appIdRaw) : undefined;
        const backup: AabBackupRecord = {
          id: `aab-${crypto.randomUUID()}`,
          appId: linkedApp?.id || null,
          appName,
          packageId,
          versionName,
          versionCode,
          originalFilename: safeOriginal,
          r2ObjectKey,
          byteSize: totalBytes,
          formattedSize: formatBytes(totalBytes),
          sha256: hash.digest('hex'),
          signedVerified: inspection.hasV1Signature,
          bundleVerified: inspection.hasBundleConfig && inspection.hasBaseManifest,
          notes,
          uploadedBy: adminEmail,
          uploadedAt: new Date().toISOString(),
        };
        store.storedAabs.unshift(backup);
        writeStore(store);
        res.status(201).json({ backup });
      });
    });
  });

  // Streaming chunk PUT for local multipart AAB upload MUST be mounted BEFORE express.json()
  app.put('/api/admin/aab-vault/multipart/:uploadId/part/:partNumber', requireAdmin, (req, res) => {
    const uploadId = (req.params.uploadId || '').trim();
    const partNumber = Number.parseInt(req.params.partNumber || '', 10);
    const adminEmail = typeof res.locals.adminEmail === 'string' ? res.locals.adminEmail : 'admin';

    if (!/^aabup-[a-f0-9-]{36}$/i.test(uploadId) || !Number.isInteger(partNumber) || partNumber < 1 || partNumber > 1000) {
      res.status(400).json({ error: 'Invalid upload session or part number.' });
      return;
    }
    const session = localAabSessions.get(uploadId);
    if (!session || Date.now() > session.expiresAt) {
      res.status(404).json({ error: 'Upload session not found or expired.' });
      return;
    }
    if (session.uploadedBy !== adminEmail) {
      res.status(403).json({ error: 'Upload session belongs to a different administrator.' });
      return;
    }

    const sessionDir = path.resolve(AAB_TMP_DIR, uploadId);
    if (!sessionDir.startsWith(AAB_TMP_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }
    fs.mkdirSync(sessionDir, { recursive: true });
    const partPath = path.resolve(sessionDir, `${partNumber}.part`);
    if (!partPath.startsWith(sessionDir + path.sep)) {
      res.status(400).json({ error: 'Invalid part path.' });
      return;
    }

    let partBytes = 0;
    let aborted = false;
    const out = fs.createWriteStream(partPath);
    const abort = (status: number, error: string) => {
      if (aborted) return;
      aborted = true;
      out.destroy();
      if (fs.existsSync(partPath)) {
        try {
          fs.unlinkSync(partPath);
        } catch {
          // ignore
        }
      }
      if (!res.headersSent) res.status(status).json({ error });
    };

    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      partBytes += chunk.length;
      if (partBytes > MAX_AAB_PART_BYTES) {
        abort(413, 'Chunk exceeds maximum part size.');
        req.destroy();
        return;
      }
      out.write(chunk);
    });
    req.on('error', () => abort(500, 'Part upload interrupted.'));
    req.on('end', () => {
      if (aborted) return;
      out.end(() => {
        let existingBytes = 0;
        for (const [pNum, info] of session.parts.entries()) {
          if (pNum !== partNumber) existingBytes += info.byteSize;
        }
        if (partBytes === 0 || existingBytes + partBytes > MAX_AAB_BYTES) {
          abort(partBytes === 0 ? 400 : 413, 'Combined upload exceeds maximum vault file size.');
          return;
        }
        session.parts.set(partNumber, { byteSize: partBytes, path: partPath });
        res.json({ ok: true, partNumber, byteSize: partBytes });
      });
    });
  });

  app.use(express.json({ limit: '6mb' }));

  // Serve validated uploaded images securely (never SVG/HTML)
  app.get('/uploads/:filename', (req, res) => {
    const rawName = req.params.filename || '';
    if (!/^[a-f0-9-]+\.(png|jpg|webp)$/i.test(rawName)) {
      res.status(404).end();
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, rawName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolved);
  });

  // Dynamic robots.txt
  app.get('/robots.txt', (req, res) => {
    const base = getBaseUrl(req);
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        `Sitemap: ${base}/sitemap.xml`,
      ].join('\n')
    );
  });

  // Dynamic sitemap.xml
  app.get('/sitemap.xml', (req, res) => {
    const base = getBaseUrl(req);
    const staticRoutes = [
      '/',
      '/apps',
      '/downloads',
      '/services',
      '/projects',
      '/about',
      '/contact',
      '/privacy',
      '/terms',
      '/app-support',
      '/app-privacy',
    ];
    const appRoutes = getPublicApps().map((item) => `/apps/${item.slug}`);
    const urls = [...staticRoutes, ...appRoutes]
      .map(
        (route) =>
          `  <url>\n    <loc>${sanitizeXml(base + route)}</loc>\n    <changefreq>${
            route === '/' || route.startsWith('/apps') ? 'weekly' : 'monthly'
          }</changefreq>\n  </url>`
      )
      .join('\n');

    res
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`
      );
  });

  // Public runtime contact configuration (merges saved Website Settings + explicit env vars)
  app.get('/api/public-config', (req, res) => {
    const store = readStore();
    const s = store.settings;
    const pick = (envVal: string | undefined, savedVal: string): string | null => {
      const e = (envVal || '').trim();
      if (e) return e;
      const sv = (savedVal || '').trim();
      return sv || null;
    };
    const safeSocial = (envVal: string | undefined, savedVal: string): string | null => {
      const chosen = pick(envVal, savedVal);
      return chosen && isSafeMediaOrLinkUrl(chosen, false) ? chosen : null;
    };
    const rawWa = pick(process.env.WHATSAPP_NUMBER, s.whatsappNumber);
    const cleanWa = rawWa ? rawWa.replace(/[^\d+]/g, '') : null;

    res.json({
      appUrl: getBaseUrl(req),
      siteTitle: s.siteTitle || 'Vashiv Digital',
      tagline: s.tagline || 'Technology. Apps. Innovation.',
      publisherName: s.publisherName || 'Lakshmi Narayanan .N',
      globalNotice: s.globalNotice || '',
      contactEmail: pick(process.env.CONTACT_EMAIL, s.contactEmail),
      whatsappNumber: cleanWa && cleanWa.length >= 8 ? cleanWa : null,
      social: {
        github: safeSocial(process.env.SOCIAL_GITHUB, s.socialGithub),
        linkedin: safeSocial(process.env.SOCIAL_LINKEDIN, s.socialLinkedin),
        x: safeSocial(process.env.SOCIAL_X, s.socialX),
        youtube: safeSocial(process.env.SOCIAL_YOUTUBE, s.socialYoutube),
      },
    });
  });

  // Public Apps Catalog API
  app.get('/api/apps', (_req, res) => {
    res.json({ apps: getPublicApps() });
  });

  app.get('/api/apps/:slug', (req, res) => {
    const slug = (req.params.slug || '').trim().toLowerCase();
    const found = getAppBySlug(slug, false);
    if (!found) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    res.json({ app: found });
  });

  // Official APK download endpoint — streams locally stored signed APKs OR redirects to verified https:// URLs
  app.get('/api/downloads/:slug/:version', (req, res) => {
    const slug = (req.params.slug || '').trim().toLowerCase();
    const versionParam = decodeURIComponent(req.params.version || '').trim();
    const found = getAppBySlug(slug, false);

    if (!found || !found.downloadAvailable) {
      res.status(404).json({ error: 'No official APK release is currently available for this application.' });
      return;
    }

    let storedFile = '';
    let targetUrl = '';
    let downloadVersion = found.version || 'release';

    if (versionParam === 'current' || versionParam === found.version) {
      storedFile = found.storedApkFilename || '';
      targetUrl = found.apkUrl;
    } else {
      const release = found.releases.find((r) => r.version === versionParam);
      storedFile = release?.storedApkFilename || '';
      targetUrl = release?.apkUrl || '';
      if (release?.version) downloadVersion = release.version;
    }

    // Serve locally stored APK securely
    if (storedFile && isValidStoredApkFilename(storedFile)) {
      const resolved = path.resolve(APKS_DIR, storedFile);
      if (!resolved.startsWith(APKS_DIR + path.sep) || !fs.existsSync(resolved)) {
        res.status(404).json({ error: 'Stored APK package was not found on server storage.' });
        return;
      }
      const store = readStore();
      const record = store.apps.find((a) => a.id === found.id);
      if (record) {
        record.downloadCount = (record.downloadCount || 0) + 1;
        writeStore(store);
      }
      const safeDownloadName = `${found.slug}-v${downloadVersion.replace(/[^a-zA-Z0-9._-]/g, '')}.apk`;
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.sendFile(resolved);
      return;
    }

    // External verified https:// APK redirect (e.g. Cloudflare R2)
    if (!targetUrl || targetUrl.startsWith('/api/downloads/') || !isSafeMediaOrLinkUrl(targetUrl, false)) {
      res.status(409).json({
        error: 'An official signed APK file or URL has not yet been configured for this release.',
      });
      return;
    }

    const store = readStore();
    const record = store.apps.find((a) => a.id === found.id);
    if (record) {
      record.downloadCount = (record.downloadCount || 0) + 1;
      writeStore(store);
    }

    res.redirect(302, targetUrl);
  });

  // Business Enquiry submission route
  app.post('/api/enquiries', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`enquiry:${ip}`, 8, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many enquiries submitted recently. Please try again later.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    if (typeof body.website === 'string' && body.website.trim().length > 0) {
      res.status(200).json({ ok: true });
      return;
    }

    const name = cleanString(body.name, 120);
    const email = cleanString(body.email, 180);
    const projectType = cleanString(body.projectType, 100);
    const message = cleanString(body.message, 3000);
    const privacyConsent = body.privacyConsent === true;

    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (!projectType) {
      res.status(400).json({ error: 'Please select a project or service type.' });
      return;
    }
    if (!message || message.length < 15) {
      res.status(400).json({ error: 'Please share at least a brief description of your project (15+ characters).' });
      return;
    }
    if (!privacyConsent) {
      res.status(400).json({ error: 'Please confirm privacy consent before submitting your enquiry.' });
      return;
    }

    const store = readStore();
    const record: EnquiryRecord = {
      id: `enq-${crypto.randomUUID()}`,
      name,
      email,
      projectType,
      message,
      privacyConsent: true,
      status: 'New',
      createdAt: new Date().toISOString(),
    };
    store.enquiries.unshift(record);
    writeStore(store);

    res.status(201).json({
      ok: true,
      enquiryId: record.id,
      message: 'Your enquiry has been received by Vashiv Digital.',
    });
  });

  // Admin auth state
  app.get('/api/admin/auth-state', (req, res) => {
    const store = readStore();
    const envPassword = getEnvAdminPassword();
    const envOverride = envPassword.length > 0;
    const configured = envOverride || Boolean(store.adminPasswordHash);
    const tokenCheck = verifyAdminToken(req.headers.authorization);
    res.json({
      configured,
      envOverride,
      envEmailRequired: getEnvAdminEmail().length > 0,
      authenticated: tokenCheck.valid,
      adminEmail: tokenCheck.valid ? tokenCheck.email || store.adminEmail || 'admin' : null,
    });
  });

  // One-time admin account setup (email/username + password; locked once claimed or when ADMIN_PASSWORD is set)
  app.post('/api/admin/setup', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`admin-setup:${ip}`, 10, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many attempts. Please wait and try again.' });
      return;
    }

    const store = readStore();
    if (getEnvAdminPassword().length > 0 || store.adminPasswordHash) {
      res.status(409).json({ error: 'Administrator credentials are already configured.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const email = cleanString(body.email, 160).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

    if (!email || email.length < 3) {
      res.status(400).json({ error: 'Please enter an administrator email or username (3+ characters).' });
      return;
    }
    if (password.length < 10 || password.length > 128) {
      res.status(400).json({ error: 'Administrator password must be between 10 and 128 characters.' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    store.adminEmail = email;
    store.adminPasswordHash = hashPasswordScrypt(password);
    writeStore(store);

    const token = issueAdminToken(email);
    res.status(201).json({
      token,
      configured: true,
      envOverride: false,
      adminEmail: email,
    });
  });

  // Admin email/username + password login
  app.post('/api/admin/login', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`admin-login:${ip}`, 10, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait 15 minutes.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const emailInput = cleanString(body.email, 160).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Password is required.' });
      return;
    }

    const envPassword = getEnvAdminPassword();
    const envEmail = getEnvAdminEmail();
    const store = readStore();

    let ok = false;
    let resolvedEmail = emailInput || 'admin';

    if (envPassword.length > 0) {
      const pwOk = timingSafeStringMatch(password, envPassword);
      const emailOk = !envEmail || timingSafeStringMatch(emailInput, envEmail);
      ok = pwOk && emailOk;
      if (envEmail) resolvedEmail = envEmail;
    } else if (store.adminPasswordHash) {
      const pwOk = verifyPasswordScrypt(password, store.adminPasswordHash);
      const storedEmail = (store.adminEmail || '').toLowerCase();
      const emailOk = !storedEmail || timingSafeStringMatch(emailInput, storedEmail);
      ok = pwOk && emailOk;
      if (storedEmail) resolvedEmail = storedEmail;
    } else {
      res.status(409).json({ error: 'Admin account has not been set up yet.' });
      return;
    }

    if (!ok) {
      res.status(401).json({ error: 'Invalid administrator email/username or password.' });
      return;
    }

    const token = issueAdminToken(resolvedEmail);
    res.json({ token, authenticated: true, adminEmail: resolvedEmail });
  });

  app.post('/api/admin/logout', (req, res) => {
    const check = verifyAdminToken(req.headers.authorization);
    if (check.jti) {
      revokedTokens.add(check.jti);
    }
    res.json({ ok: true });
  });

  // Protected admin dashboard summary
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const store = readStore();
    const apps = store.apps;
    res.json({
      totalApps: apps.length,
      publishedApps: apps.filter((a) => a.published).length,
      draftApps: apps.filter((a) => !a.published).length,
      apkReadyApps: apps.filter((a) => a.downloadAvailable && (a.apkUrl || a.storedApkFilename)).length,
      playStoreApps: apps.filter((a) => Boolean(a.playStoreUrl)).length,
      totalDownloads: apps.reduce((sum, a) => sum + (a.downloadCount || 0), 0),
      storedApksCount: store.storedApks.length,
      aabBackupsCount: store.storedAabs.length,
      newEnquiries: store.enquiries.filter((e) => e.status === 'New').length,
      totalEnquiries: store.enquiries.length,
      storageMode: 'local-disk (data/store.json · data/uploads · data/apks · data/aab-vault)',
      envOverride: getEnvAdminPassword().length > 0,
    });
  });

  // Private AAB Backup Vault (Super Admin only — NEVER exposed publicly)
  app.get('/api/admin/aab-vault', requireAdmin, (_req, res) => {
    const backups = readStore().storedAabs;
    const totalBytes = backups.reduce((sum, b) => sum + b.byteSize, 0);
    res.json({
      backups,
      summary: {
        totalBackups: backups.length,
        totalBytes,
        formattedTotalSize: formatBytes(totalBytes),
        maxSingleUploadBytes: MAX_SINGLE_AAB_BYTES,
        maxMultipartUploadBytes: MAX_AAB_BYTES,
        partSizeBytes: AAB_PART_SIZE_BYTES,
        storageBackend: 'local-disk-private (data/aab-vault/)',
      },
    });
  });

  app.post('/api/admin/aab-vault/multipart/start', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const rawOriginal = cleanString(body.originalFilename, 160);
    if (!rawOriginal || !/\.aab$/i.test(rawOriginal)) {
      res.status(400).json({ error: 'Only signed Android App Bundle (.aab) files are accepted.' });
      return;
    }
    const appName = cleanString(body.appName, 100);
    const packageId = cleanString(body.packageId, 150);
    const versionName = cleanString(body.versionName, 40);
    const versionCode = parseVersionCode(body.versionCode);
    const appIdRaw = cleanString(body.appId, 80);
    const notes = cleanString(body.notes, 2000);
    const totalBytes =
      typeof body.totalBytes === 'number' && Number.isFinite(body.totalBytes)
        ? Math.floor(body.totalBytes)
        : 0;
    const adminEmail = typeof res.locals.adminEmail === 'string' ? res.locals.adminEmail : 'admin';

    if (!appName || !isValidAndroidPackageId(packageId) || !isValidVersionName(versionName) || versionCode === null) {
      res.status(400).json({
        error: 'Valid app name, package ID, version name, and positive integer version code are required.',
      });
      return;
    }
    if (totalBytes < 64 || totalBytes > MAX_AAB_BYTES) {
      res.status(400).json({
        error: `File size must be between 64 bytes and ${Math.round(MAX_AAB_BYTES / (1024 * 1024))} MB.`,
      });
      return;
    }

    // Purge expired local sessions
    const now = Date.now();
    for (const [sid, s] of localAabSessions.entries()) {
      if (now > s.expiresAt) {
        cleanupLocalSessionDir(sid);
        localAabSessions.delete(sid);
      }
    }

    const store = readStore();
    const linkedApp = appIdRaw ? store.apps.find((a) => a.id === appIdRaw) : undefined;
    const filename = `${crypto.randomUUID()}.aab`;
    const sessionId = `aabup-${crypto.randomUUID()}`;
    localAabSessions.set(sessionId, {
      id: sessionId,
      filename,
      r2ObjectKey: `aab-vault/${filename}`,
      originalFilename: sanitizeOriginalAabFilename(rawOriginal),
      appId: linkedApp?.id || null,
      appName,
      packageId,
      versionName,
      versionCode,
      notes,
      totalBytes,
      parts: new Map(),
      uploadedBy: adminEmail,
      createdAt: new Date().toISOString(),
      expiresAt: now + 1000 * 60 * 60 * 2,
    });
    res.status(201).json({ uploadId: sessionId, partSizeBytes: AAB_PART_SIZE_BYTES });
  });

  app.post('/api/admin/aab-vault/multipart/:uploadId/complete', requireAdmin, (req, res) => {
    const uploadId = (req.params.uploadId || '').trim();
    const adminEmail = typeof res.locals.adminEmail === 'string' ? res.locals.adminEmail : 'admin';
    const session = localAabSessions.get(uploadId);
    if (!session || Date.now() > session.expiresAt) {
      res.status(404).json({ error: 'Upload session not found or expired.' });
      return;
    }
    if (session.uploadedBy !== adminEmail) {
      res.status(403).json({ error: 'Upload session belongs to a different administrator.' });
      return;
    }
    if (session.parts.size === 0) {
      res.status(400).json({ error: 'No uploaded parts found for this session.' });
      return;
    }

    const finalPath = path.resolve(AAB_VAULT_DIR, session.filename);
    const tempPath = path.resolve(AAB_VAULT_DIR, `${session.filename}.part`);
    if (!finalPath.startsWith(AAB_VAULT_DIR + path.sep) || !tempPath.startsWith(AAB_VAULT_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }

    try {
      const sortedParts = Array.from(session.parts.entries()).sort((a, b) => a[0] - b[0]);
      const outFd = fs.openSync(tempPath, 'w');
      try {
        for (const [, part] of sortedParts) {
          const data = fs.readFileSync(part.path);
          fs.writeSync(outFd, data);
        }
      } finally {
        fs.closeSync(outFd);
      }

      const verified = verifyLocalAabFile(tempPath);
      if (!verified.ok) {
        if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
        cleanupLocalSessionDir(uploadId);
        localAabSessions.delete(uploadId);
        res.status(verified.status).json({ error: verified.error });
        return;
      }

      fs.renameSync(tempPath, finalPath);
      cleanupLocalSessionDir(uploadId);
      localAabSessions.delete(uploadId);

      const store = readStore();
      const backup: AabBackupRecord = {
        id: `aab-${crypto.randomUUID()}`,
        appId: session.appId,
        appName: session.appName,
        packageId: session.packageId,
        versionName: session.versionName,
        versionCode: session.versionCode,
        originalFilename: session.originalFilename,
        r2ObjectKey: session.r2ObjectKey,
        byteSize: verified.byteSize,
        formattedSize: formatBytes(verified.byteSize),
        sha256: verified.sha256,
        signedVerified: verified.signedVerified,
        bundleVerified: verified.bundleVerified,
        notes: session.notes,
        uploadedBy: session.uploadedBy,
        uploadedAt: new Date().toISOString(),
      };
      store.storedAabs.unshift(backup);
      writeStore(store);
      res.status(201).json({ backup });
    } catch {
      if (fs.existsSync(tempPath)) {
        try {
          fs.unlinkSync(tempPath);
        } catch {
          // ignore
        }
      }
      cleanupLocalSessionDir(uploadId);
      localAabSessions.delete(uploadId);
      res.status(500).json({ error: 'Failed to assemble and verify AAB backup.' });
    }
  });

  app.delete('/api/admin/aab-vault/multipart/:uploadId', requireAdmin, (req, res) => {
    const uploadId = (req.params.uploadId || '').trim();
    const adminEmail = typeof res.locals.adminEmail === 'string' ? res.locals.adminEmail : 'admin';
    const session = localAabSessions.get(uploadId);
    if (!session) {
      res.json({ ok: true });
      return;
    }
    if (session.uploadedBy !== adminEmail) {
      res.status(403).json({ error: 'Upload session belongs to a different administrator.' });
      return;
    }
    cleanupLocalSessionDir(uploadId);
    localAabSessions.delete(uploadId);
    res.json({ ok: true });
  });

  app.get('/api/admin/aab-vault/:id/download', requireAdmin, (req, res) => {
    const store = readStore();
    const backup = store.storedAabs.find((b) => b.id === req.params.id);
    if (!backup || !isValidAabObjectKey(backup.r2ObjectKey)) {
      res.status(404).json({ error: 'AAB backup record not found.' });
      return;
    }
    const localName = backup.r2ObjectKey.slice('aab-vault/'.length);
    if (!isValidAabLocalFilename(localName) || !isValidUuid(localName.slice(0, -4))) {
      res.status(404).json({ error: 'AAB backup file reference is invalid.' });
      return;
    }
    const resolved = path.resolve(AAB_VAULT_DIR, localName);
    if (!resolved.startsWith(AAB_VAULT_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'AAB binary was not found on local vault storage.' });
      return;
    }
    const safeName = buildSafeAabDownloadFilename(backup.packageId, backup.versionName, backup.versionCode);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Aab-Sha256', backup.sha256);
    res.sendFile(resolved);
  });

  app.delete('/api/admin/aab-vault/:id', requireAdmin, (req, res) => {
    const store = readStore();
    const idx = store.storedAabs.findIndex((b) => b.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'AAB backup record not found.' });
      return;
    }
    const target = store.storedAabs[idx];
    if (isValidAabObjectKey(target.r2ObjectKey)) {
      const localName = target.r2ObjectKey.slice('aab-vault/'.length);
      if (isValidAabLocalFilename(localName)) {
        const resolved = path.resolve(AAB_VAULT_DIR, localName);
        if (resolved.startsWith(AAB_VAULT_DIR + path.sep) && fs.existsSync(resolved)) {
          fs.unlinkSync(resolved);
        }
      }
    }
    store.storedAabs.splice(idx, 1);
    writeStore(store);
    res.json({ ok: true });
  });

  // Protected admin APK storage listing & deletion
  app.get('/api/admin/apks', requireAdmin, (_req, res) => {
    res.json({ apks: readStore().storedApks });
  });

  app.delete('/api/admin/apks/:id', requireAdmin, (req, res) => {
    const store = readStore();
    const idx = store.storedApks.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Stored APK record not found.' });
      return;
    }
    const target = store.storedApks[idx];
    if (isValidStoredApkFilename(target.filename)) {
      const resolved = path.resolve(APKS_DIR, target.filename);
      if (resolved.startsWith(APKS_DIR + path.sep) && fs.existsSync(resolved)) {
        fs.unlinkSync(resolved);
      }
    }
    // Detach from any app still referencing this deleted binary
    store.apps.forEach((a) => {
      if (a.storedApkFilename === target.filename) {
        a.storedApkFilename = undefined;
        a.apkUrl = '';
        a.downloadAvailable = false;
      }
      a.releases.forEach((r) => {
        if (r.storedApkFilename === target.filename) {
          r.storedApkFilename = undefined;
          r.apkUrl = undefined;
        }
      });
    });
    store.storedApks.splice(idx, 1);
    writeStore(store);
    res.json({ ok: true });
  });

  // Protected admin apps routes
  app.get('/api/admin/apps', requireAdmin, (_req, res) => {
    res.json({ apps: getAllApps() });
  });

  app.post('/api/admin/apps', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const name = cleanString(body.name, 80);
    const slug = cleanString(body.slug, 64).toLowerCase();
    const category = cleanString(body.category, 80) || 'Android Application';

    if (!name || !isValidSlug(slug)) {
      res.status(400).json({ error: 'Provide a valid app name and URL slug (lowercase letters, numbers, hyphens).' });
      return;
    }

    const store = readStore();
    if (store.apps.some((a) => a.slug === slug)) {
      res.status(409).json({ error: 'An application with this slug already exists.' });
      return;
    }

    const iconUrl = cleanString(body.iconUrl, 500);
    const playStoreUrl = cleanString(body.playStoreUrl, 500);
    const apkUrl = cleanString(body.apkUrl, 500);
    const sha256 = cleanString(body.sha256, 64);

    if (
      !isSafeMediaOrLinkUrl(iconUrl, true) ||
      !isSafeMediaOrLinkUrl(playStoreUrl, false) ||
      !isSafeMediaOrLinkUrl(apkUrl, true)
    ) {
      res.status(400).json({ error: 'URLs must use valid https:// or http:// schemes (or approved local asset paths).' });
      return;
    }
    if (!isValidSha256(sha256)) {
      res.status(400).json({ error: 'SHA-256 checksum must be exactly 64 hexadecimal characters.' });
      return;
    }

    const status = VALID_STATUSES.includes(body.releaseStatus as ReleaseStatus)
      ? (body.releaseStatus as ReleaseStatus)
      : 'Coming Soon';

    const storedApkFilename =
      typeof body.storedApkFilename === 'string' && isValidStoredApkFilename(body.storedApkFilename)
        ? body.storedApkFilename
        : undefined;

    const newApp: AppRecord = {
      id: `app-${crypto.randomUUID()}`,
      slug,
      name,
      tagline: cleanString(body.tagline, 180) || `${name} by Vashiv Digital.`,
      category,
      shortDescription: cleanString(body.shortDescription, 400) || `${name} is under active planning at Vashiv Digital.`,
      fullDescription: cleanString(body.fullDescription, 3000) || cleanString(body.shortDescription, 400),
      iconUrl,
      screenshots: cleanStringArray(body.screenshots, 12, 500).filter((u) => isSafeMediaOrLinkUrl(u, true)),
      features: cleanStringArray(body.features, 20, 160),
      languages: cleanStringArray(body.languages, 10, 40).length ? cleanStringArray(body.languages, 10, 40) : ['English'],
      technologies: cleanStringArray(body.technologies, 16, 60),
      backendArchitecture: cleanString(body.backendArchitecture, 800) || 'Independent application architecture.',
      releaseStatus: status,
      version: cleanString(body.version, 40) || 'Not yet released',
      lastUpdated: cleanString(body.lastUpdated, 40) || 'Not yet published',
      minAndroid: cleanString(body.minAndroid, 40) || 'To be announced',
      apkSize: cleanString(body.apkSize, 40) || 'Not yet packaged',
      apkUrl,
      storedApkFilename,
      sha256,
      playStoreUrl,
      packageId: cleanString(body.packageId, 120),
      featured: Boolean(body.featured),
      published: body.published !== false,
      downloadAvailable: Boolean(body.downloadAvailable && (apkUrl || storedApkFilename)),
      offlineCapable: Boolean(body.offlineCapable),
      accentTone: VALID_ACCENTS.includes(body.accentTone as AppRecord['accentTone'])
        ? (body.accentTone as AppRecord['accentTone'])
        : 'emerald',
      releases: [],
      previewKind: VALID_PREVIEWS.includes(body.previewKind as AppRecord['previewKind'])
        ? (body.previewKind as AppRecord['previewKind'])
        : 'generic',
      downloadCount: 0,
    };

    const initialNotes = cleanString(body.initialReleaseNotes, 2000);
    if (initialNotes && newApp.version !== 'Not yet released') {
      newApp.releases.push({
        id: `rel-${crypto.randomUUID()}`,
        version: newApp.version,
        releaseDate: newApp.lastUpdated !== 'Not yet published' ? newApp.lastUpdated : new Date().toISOString().slice(0, 10),
        fileSize: newApp.apkSize !== 'Not yet packaged' ? newApp.apkSize : undefined,
        minAndroid: newApp.minAndroid !== 'To be announced' ? newApp.minAndroid : undefined,
        sha256: sha256 || undefined,
        apkUrl: apkUrl || undefined,
        storedApkFilename,
        notes: initialNotes,
        isCurrent: true,
      });
    }

    if (storedApkFilename) {
      const apkRec = store.storedApks.find((k) => k.filename === storedApkFilename);
      if (apkRec) {
        apkRec.appId = newApp.id;
        apkRec.appName = newApp.name;
      }
    }

    store.apps.push(newApp);
    writeStore(store);
    res.status(201).json({ app: newApp });
  });

  app.put('/api/admin/apps/:id', requireAdmin, (req, res) => {
    const existing = getAppById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const iconUrl = body.iconUrl !== undefined ? cleanString(body.iconUrl, 500) : existing.iconUrl;
    const playStoreUrl = body.playStoreUrl !== undefined ? cleanString(body.playStoreUrl, 500) : existing.playStoreUrl;
    const apkUrl = body.apkUrl !== undefined ? cleanString(body.apkUrl, 500) : existing.apkUrl;
    const sha256 = body.sha256 !== undefined ? cleanString(body.sha256, 64) : existing.sha256;

    if (
      !isSafeMediaOrLinkUrl(iconUrl, true) ||
      !isSafeMediaOrLinkUrl(playStoreUrl, false) ||
      !isSafeMediaOrLinkUrl(apkUrl, true)
    ) {
      res.status(400).json({ error: 'One or more URLs contain an invalid protocol or path.' });
      return;
    }
    if (!isValidSha256(sha256)) {
      res.status(400).json({ error: 'SHA-256 checksum must be 64 hexadecimal characters (or empty).' });
      return;
    }

    const store = readStore();
    const idx = store.apps.findIndex((a) => a.id === existing.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }

    const screenshots =
      body.screenshots !== undefined
        ? cleanStringArray(body.screenshots, 12, 500).filter((u) => isSafeMediaOrLinkUrl(u, true))
        : existing.screenshots;

    const storedApkFilename =
      body.storedApkFilename !== undefined
        ? typeof body.storedApkFilename === 'string' && isValidStoredApkFilename(body.storedApkFilename)
          ? body.storedApkFilename
          : undefined
        : existing.storedApkFilename;

    const updated: AppRecord = {
      ...existing,
      name: body.name !== undefined ? cleanString(body.name, 80) || existing.name : existing.name,
      tagline: body.tagline !== undefined ? cleanString(body.tagline, 180) : existing.tagline,
      category: body.category !== undefined ? cleanString(body.category, 80) || existing.category : existing.category,
      shortDescription:
        body.shortDescription !== undefined ? cleanString(body.shortDescription, 400) : existing.shortDescription,
      fullDescription:
        body.fullDescription !== undefined ? cleanString(body.fullDescription, 3000) : existing.fullDescription,
      iconUrl,
      screenshots,
      features: body.features !== undefined ? cleanStringArray(body.features, 20, 160) : existing.features,
      languages: body.languages !== undefined ? cleanStringArray(body.languages, 10, 40) : existing.languages,
      technologies:
        body.technologies !== undefined ? cleanStringArray(body.technologies, 16, 60) : existing.technologies,
      backendArchitecture:
        body.backendArchitecture !== undefined
          ? cleanString(body.backendArchitecture, 800)
          : existing.backendArchitecture,
      releaseStatus: VALID_STATUSES.includes(body.releaseStatus as ReleaseStatus)
        ? (body.releaseStatus as ReleaseStatus)
        : existing.releaseStatus,
      version: body.version !== undefined ? cleanString(body.version, 40) : existing.version,
      lastUpdated: body.lastUpdated !== undefined ? cleanString(body.lastUpdated, 40) : existing.lastUpdated,
      minAndroid: body.minAndroid !== undefined ? cleanString(body.minAndroid, 40) : existing.minAndroid,
      apkSize: body.apkSize !== undefined ? cleanString(body.apkSize, 40) : existing.apkSize,
      apkUrl,
      storedApkFilename,
      sha256,
      playStoreUrl,
      packageId: body.packageId !== undefined ? cleanString(body.packageId, 120) : existing.packageId,
      featured: body.featured !== undefined ? Boolean(body.featured) : existing.featured,
      published: body.published !== undefined ? Boolean(body.published) : existing.published,
      downloadAvailable:
        (body.downloadAvailable !== undefined ? Boolean(body.downloadAvailable) : existing.downloadAvailable) &&
        Boolean(apkUrl || storedApkFilename),
      offlineCapable: body.offlineCapable !== undefined ? Boolean(body.offlineCapable) : existing.offlineCapable,
    };

    store.apps[idx] = updated;
    writeStore(store);
    res.json({ app: updated });
  });

  app.delete('/api/admin/apps/:id', requireAdmin, (req, res) => {
    const store = readStore();
    const target = store.apps.find((a) => a.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    const filesToDelete = new Set<string>();
    if (target.storedApkFilename) filesToDelete.add(target.storedApkFilename);
    for (const r of target.releases) {
      if (r.storedApkFilename) filesToDelete.add(r.storedApkFilename);
    }
    store.storedApks = store.storedApks.filter((k) => {
      if (k.appId === target.id) {
        filesToDelete.add(k.filename);
        return false;
      }
      return true;
    });
    for (const fname of filesToDelete) {
      if (isValidStoredApkFilename(fname)) {
        const resolved = path.resolve(APKS_DIR, fname);
        if (resolved.startsWith(APKS_DIR + path.sep) && fs.existsSync(resolved)) {
          fs.unlinkSync(resolved);
        }
      }
    }
    store.apps = store.apps.filter((a) => a.id !== req.params.id);
    writeStore(store);
    res.json({ ok: true });
  });

  // Add release notes & version entry
  app.post('/api/admin/apps/:id/releases', requireAdmin, (req, res) => {
    const store = readStore();
    const appRecord = store.apps.find((a) => a.id === req.params.id);
    if (!appRecord) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const version = cleanString(body.version, 40);
    const releaseDate = cleanString(body.releaseDate, 40) || new Date().toISOString().slice(0, 10);
    const notes = cleanString(body.notes, 2000);
    const apkUrl = cleanString(body.apkUrl, 500);
    const sha256 = cleanString(body.sha256, 64);
    const fileSize = cleanString(body.fileSize, 40);
    const minAndroid = cleanString(body.minAndroid, 40);
    const setAsCurrent = body.isCurrent !== false;

    if (!version || !notes) {
      res.status(400).json({ error: 'Release version and release notes are required.' });
      return;
    }
    if (apkUrl && !isSafeMediaOrLinkUrl(apkUrl, true)) {
      res.status(400).json({ error: 'APK URL must be a valid https:// or http:// address.' });
      return;
    }
    if (!isValidSha256(sha256)) {
      res.status(400).json({ error: 'SHA-256 checksum must be 64 hexadecimal characters.' });
      return;
    }

    if (setAsCurrent) {
      appRecord.releases.forEach((r) => {
        r.isCurrent = false;
      });
    }

    const entry: ReleaseEntry = {
      id: `rel-${crypto.randomUUID()}`,
      version,
      releaseDate,
      fileSize: fileSize || undefined,
      minAndroid: minAndroid || undefined,
      sha256: sha256 || undefined,
      apkUrl: apkUrl || undefined,
      notes,
      isCurrent: setAsCurrent,
    };

    appRecord.releases.unshift(entry);
    if (setAsCurrent) {
      appRecord.version = version;
      appRecord.lastUpdated = releaseDate;
      if (fileSize) appRecord.apkSize = fileSize;
      if (minAndroid) appRecord.minAndroid = minAndroid;
      if (sha256) appRecord.sha256 = sha256;
      if (apkUrl) {
        appRecord.apkUrl = apkUrl;
        appRecord.downloadAvailable = true;
      }
    }

    writeStore(store);
    res.status(201).json({ app: appRecord, release: entry });
  });

  // Promote an existing release history entry as current
  app.post('/api/admin/apps/:id/releases/:releaseId/activate', requireAdmin, (req, res) => {
    const store = readStore();
    const appRecord = store.apps.find((a) => a.id === req.params.id);
    if (!appRecord) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    const target = appRecord.releases.find((r) => r.id === req.params.releaseId);
    if (!target) {
      res.status(404).json({ error: 'Release entry not found.' });
      return;
    }
    appRecord.releases.forEach((r) => {
      r.isCurrent = r.id === target.id;
    });
    appRecord.version = target.version;
    appRecord.lastUpdated = target.releaseDate;
    if (target.fileSize) appRecord.apkSize = target.fileSize;
    if (target.minAndroid) appRecord.minAndroid = target.minAndroid;
    if (target.sha256) appRecord.sha256 = target.sha256;
    if (target.apkUrl) appRecord.apkUrl = target.apkUrl;
    if (target.storedApkFilename) appRecord.storedApkFilename = target.storedApkFilename;
    writeStore(store);
    res.json({ app: appRecord });
  });

  // Delete a release history entry
  app.delete('/api/admin/apps/:id/releases/:releaseId', requireAdmin, (req, res) => {
    const store = readStore();
    const appRecord = store.apps.find((a) => a.id === req.params.id);
    if (!appRecord) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    appRecord.releases = appRecord.releases.filter((r) => r.id !== req.params.releaseId);
    writeStore(store);
    res.json({ app: appRecord });
  });

  // Upload validated image asset (PNG, JPG, WebP only — verified by magic bytes)
  app.post('/api/admin/upload', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only PNG, JPEG, or WebP image uploads are accepted.' });
      return;
    }
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) {
      res.status(400).json({ error: 'Image file must be under 4 MB.' });
      return;
    }
    const detected = detectImageType(buffer);
    if (!detected) {
      res.status(400).json({ error: 'Uploaded file signature does not match a valid PNG, JPEG, or WebP image.' });
      return;
    }
    const filename = `${crypto.randomUUID()}${detected.ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({ url: `/uploads/${filename}` });
  });

  // Admin Website Settings
  app.get('/api/admin/settings', requireAdmin, (_req, res) => {
    res.json({ settings: readStore().settings });
  });

  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const store = readStore();
    const socialFields = ['socialGithub', 'socialLinkedin', 'socialX', 'socialYoutube'] as const;
    for (const key of socialFields) {
      const val = cleanString(body[key], 300);
      if (val && !isSafeMediaOrLinkUrl(val, false)) {
        res.status(400).json({ error: `Invalid URL format for ${key}. Use https:// or http://.` });
        return;
      }
    }
    const nextSettings: WebsiteSettings = {
      siteTitle: cleanString(body.siteTitle, 80) || 'Vashiv Digital',
      tagline: cleanString(body.tagline, 120) || 'Technology. Apps. Innovation.',
      publisherName: cleanString(body.publisherName, 100) || 'Lakshmi Narayanan .N',
      contactEmail: cleanString(body.contactEmail, 180),
      whatsappNumber: cleanString(body.whatsappNumber, 30),
      socialGithub: cleanString(body.socialGithub, 300),
      socialLinkedin: cleanString(body.socialLinkedin, 300),
      socialX: cleanString(body.socialX, 300),
      socialYoutube: cleanString(body.socialYoutube, 300),
      globalNotice: cleanString(body.globalNotice, 240),
    };
    store.settings = nextSettings;
    writeStore(store);
    res.json({ settings: nextSettings });
  });

  // Admin enquiries management
  app.get('/api/admin/enquiries', requireAdmin, (_req, res) => {
    res.json({ enquiries: readStore().enquiries });
  });

  app.patch('/api/admin/enquiries/:id', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const status = body.status as EnquiryStatus;
    if (!VALID_ENQUIRY_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid enquiry status.' });
      return;
    }
    const store = readStore();
    const record = store.enquiries.find((e) => e.id === req.params.id);
    if (!record) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }
    record.status = status;
    writeStore(store);
    res.json({ enquiry: record });
  });

  // Export catalog JSON (excludes password hash) for Cloudflare D1/R2 backup or migration
  app.get('/api/admin/export', requireAdmin, (_req, res) => {
    const store = readStore();
    res.json({
      schemaVersion: store.schemaVersion,
      exportedAt: new Date().toISOString(),
      settings: store.settings,
      apps: store.apps,
      storedApks: store.storedApks,
      aabBackups: store.storedAabs,
      enquiriesCount: store.enquiries.length,
    });
  });

  // Vite dev middleware vs static production serving
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false, watch: null },
      appType: 'spa',
    });
    // Vite 8 middlewareMode still emits transport.connect() in /@vite/client even when hmr/ws are false;
    // strip that startup call so the proxied iframe never logs a failed HMR WebSocket error.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            /transport\.connect\(createHMRHandler\(handleMessage\)\);/g,
            '/* HMR WebSocket disabled in proxied preview */'
          )
          .replace(
            /else throw new SendBeforeConnectError\("send was called before connect"\);/g,
            'else return;'
          );
        res.setHeader('Cache-Control', 'no-store');
        res.type('application/javascript').send(patched);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API endpoint not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vashiv Digital server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
