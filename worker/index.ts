import type {
  AabBackupRecord,
  AppRecord,
  EnquiryRecord,
  EnquiryStatus,
  ReleaseEntry,
  ReleaseStatus,
  StoredApkRecord,
  WebsiteSettings,
} from '../src/types.ts';
import { streamAndVerifyAabToR2, verifyCompletedAabInR2 } from './aab.ts';
import { streamAndVerifyApkToR2 } from './apk.ts';
import {
  activateRelease,
  addRelease,
  checkRateLimit,
  createAabUploadSession,
  createApp,
  deleteAabBackup,
  deleteAabUploadSession,
  deleteApp,
  deleteRelease,
  deleteStoredApk,
  ensureSchema,
  getAabBackupById,
  getAabUploadSession,
  getAllApps,
  getAppById,
  getAppBySlug,
  getMeta,
  getOrCreateSessionSecret,
  getSettings,
  incrementDownloadCount,
  insertAabBackup,
  insertEnquiry,
  insertStoredApk,
  isTokenRevoked,
  listAabBackups,
  listEnquiries,
  listStoredApks,
  revokeToken,
  saveSettings,
  setMeta,
  updateAabUploadSessionParts,
  updateApp,
  updateEnquiryStatus,
} from './db.ts';
import {
  base64ToBytes,
  buildSafeAabDownloadFilename,
  cleanString,
  cleanStringArray,
  decodeHeaderText,
  detectImageType,
  formatBytes,
  getClientIp,
  hashPasswordPbkdf2,
  isSafeMediaOrLinkUrl,
  issueAdminToken,
  isValidAabObjectKey,
  isValidAndroidPackageId,
  isValidSha256,
  isValidSlug,
  isValidStoredApkFilename,
  isValidUploadImageFilename,
  isValidVersionName,
  parseVersionCode,
  sanitizeOriginalAabFilename,
  sanitizeXml,
  timingSafeStringMatch,
  verifyAdminToken,
  verifyPasswordPbkdf2,
} from './security.ts';
import {
  AAB_VAULT_PREFIX,
  type Env,
  MAX_AAB_BYTES,
  MAX_AAB_PART_BYTES,
  MAX_IMAGE_BYTES,
  MAX_SINGLE_AAB_BYTES,
  R2_PART_SIZE_BYTES,
  VALID_ACCENTS,
  VALID_ENQUIRY_STATUSES,
  VALID_PREVIEWS,
  VALID_STATUSES,
} from './types.ts';

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(k)) headers.set(k, v);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function jsonResponse(data: unknown, status = 200): Response {
  return withSecurityHeaders(
    new Response(JSON.stringify(data), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    })
  );
}

function getEnvAdminPassword(env: Env): string {
  return (env.ADMIN_PASSWORD || '').trim();
}

function getEnvAdminEmail(env: Env): string {
  return (env.ADMIN_EMAIL || env.ADMIN_USERNAME || '').trim().toLowerCase();
}

function getBaseUrl(request: Request, env: Env): string {
  const envUrl = (env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && envUrl.startsWith('http') && !envUrl.includes('MY_APP_URL')) {
    return envUrl;
  }
  return new URL(request.url).origin;
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const parsed = (await request.json()) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function requireAdmin(
  request: Request,
  env: Env
): Promise<{ ok: true; jti: string; email: string; exp: number } | { ok: false; response: Response }> {
  const secret = await getOrCreateSessionSecret(env.DB, env.SESSION_SECRET);
  const check = await verifyAdminToken(request.headers.get('authorization'), secret);
  if (!check.valid || !check.jti || !check.exp) {
    return { ok: false, response: jsonResponse({ error: 'Authentication required.' }, 401) };
  }
  const revoked = await isTokenRevoked(env.DB, check.jti);
  if (revoked) {
    return { ok: false, response: jsonResponse({ error: 'Session has been signed out.' }, 401) };
  }
  return { ok: true, jti: check.jti, email: check.email || 'admin', exp: check.exp };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const method = request.method.toUpperCase();

    // Only hit D1/R2 for dynamic API, media upload, and SEO routes.
    const isDynamic =
      pathname.startsWith('/api/') ||
      pathname.startsWith('/uploads/') ||
      pathname === '/sitemap.xml' ||
      pathname === '/robots.txt';

    if (!isDynamic) {
      return withSecurityHeaders(await env.ASSETS.fetch(request));
    }

    try {
      // Serve validated uploaded images directly from R2_ASSETS (never SVG/HTML)
      if (pathname.startsWith('/uploads/') && method === 'GET') {
        const filename = pathname.slice('/uploads/'.length);
        if (!isValidUploadImageFilename(filename)) {
          return withSecurityHeaders(new Response(null, { status: 404 }));
        }
        const obj = await env.R2_ASSETS.get(filename);
        if (!obj) {
          return withSecurityHeaders(new Response(null, { status: 404 }));
        }
        const headers = new Headers(SECURITY_HEADERS);
        headers.set('Content-Type', obj.httpMetadata?.contentType || 'application/octet-stream');
        headers.set('Cache-Control', 'public, max-age=86400');
        headers.set('ETag', obj.httpEtag);
        return new Response(obj.body, { status: 200, headers });
      }

      // Dynamic robots.txt
      if (pathname === '/robots.txt' && method === 'GET') {
        const base = getBaseUrl(request, env);
        const txt = [
          'User-agent: *',
          'Allow: /',
          'Disallow: /admin',
          'Disallow: /api/',
          `Sitemap: ${base}/sitemap.xml`,
        ].join('\n');
        return withSecurityHeaders(
          new Response(txt, { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
        );
      }

      await ensureSchema(env.DB);

      // Dynamic sitemap.xml from D1
      if (pathname === '/sitemap.xml' && method === 'GET') {
        const base = getBaseUrl(request, env);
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
        const publicApps = await getAllApps(env.DB, true);
        const appRoutes = publicApps.map((a) => `/apps/${a.slug}`);
        const urls = [...staticRoutes, ...appRoutes]
          .map(
            (route) =>
              `  <url>\n    <loc>${sanitizeXml(base + route)}</loc>\n    <changefreq>${
                route === '/' || route.startsWith('/apps') ? 'weekly' : 'monthly'
              }</changefreq>\n  </url>`
          )
          .join('\n');
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;
        return withSecurityHeaders(
          new Response(xml, { status: 200, headers: { 'Content-Type': 'application/xml; charset=utf-8' } })
        );
      }

      // Public runtime contact configuration (merges saved D1 settings + env vars)
      if (pathname === '/api/public-config' && method === 'GET') {
        const s = await getSettings(env.DB);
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
        const rawWa = pick(env.WHATSAPP_NUMBER, s.whatsappNumber);
        const cleanWa = rawWa ? rawWa.replace(/[^\d+]/g, '') : null;

        return jsonResponse({
          appUrl: getBaseUrl(request, env),
          siteTitle: s.siteTitle || 'Vashiv Digital',
          tagline: s.tagline || 'Technology. Apps. Innovation.',
          publisherName: s.publisherName || 'Lakshmi Narayanan .N',
          globalNotice: s.globalNotice || '',
          contactEmail: pick(env.CONTACT_EMAIL, s.contactEmail),
          whatsappNumber: cleanWa && cleanWa.length >= 8 ? cleanWa : null,
          social: {
            github: safeSocial(env.SOCIAL_GITHUB, s.socialGithub),
            linkedin: safeSocial(env.SOCIAL_LINKEDIN, s.socialLinkedin),
            x: safeSocial(env.SOCIAL_X, s.socialX),
            youtube: safeSocial(env.SOCIAL_YOUTUBE, s.socialYoutube),
          },
        });
      }

      // Public catalog endpoints
      if (pathname === '/api/apps' && method === 'GET') {
        const apps = await getAllApps(env.DB, true);
        return jsonResponse({ apps });
      }

      const appSlugMatch = /^\/api\/apps\/([^/]+)$/.exec(pathname);
      if (appSlugMatch && method === 'GET') {
        const slug = decodeURIComponent(appSlugMatch[1]).trim().toLowerCase();
        const found = await getAppBySlug(env.DB, slug, false);
        if (!found) return jsonResponse({ error: 'Application not found.' }, 404);
        return jsonResponse({ app: found });
      }

      // Official APK download endpoint — streams from R2_APKS or redirects to verified https:// URL
      const downloadMatch = /^\/api\/downloads\/([^/]+)\/([^/]+)$/.exec(pathname);
      if (downloadMatch && method === 'GET') {
        const slug = decodeURIComponent(downloadMatch[1]).trim().toLowerCase();
        const versionParam = decodeURIComponent(downloadMatch[2]).trim();
        const found = await getAppBySlug(env.DB, slug, false);

        if (!found || !found.downloadAvailable) {
          return jsonResponse(
            { error: 'No official APK release is currently available for this application.' },
            404
          );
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

        if (storedFile && isValidStoredApkFilename(storedFile)) {
          const obj = await env.R2_APKS.get(storedFile);
          if (!obj) {
            return jsonResponse({ error: 'Stored APK package was not found in R2 storage.' }, 404);
          }
          await incrementDownloadCount(env.DB, found.id);
          const safeDownloadName = `${found.slug}-v${downloadVersion.replace(/[^a-zA-Z0-9._-]/g, '')}.apk`;
          const headers = new Headers(SECURITY_HEADERS);
          headers.set('Content-Type', 'application/vnd.android.package-archive');
          headers.set('Content-Disposition', `attachment; filename="${safeDownloadName}"`);
          headers.set('ETag', obj.httpEtag);
          if (obj.size > 0) headers.set('Content-Length', String(obj.size));
          return new Response(obj.body, { status: 200, headers });
        }

        if (!targetUrl || targetUrl.startsWith('/api/downloads/') || !isSafeMediaOrLinkUrl(targetUrl, false)) {
          return jsonResponse(
            { error: 'An official signed APK file or URL has not yet been configured for this release.' },
            409
          );
        }

        await incrementDownloadCount(env.DB, found.id);
        return Response.redirect(targetUrl, 302);
      }

      // Business enquiry submission
      if (pathname === '/api/enquiries' && method === 'POST') {
        const ip = getClientIp(request);
        const allowed = await checkRateLimit(env.DB, `enquiry:${ip}`, 8, 15 * 60 * 1000);
        if (!allowed) {
          return jsonResponse(
            { error: 'Too many enquiries submitted recently. Please try again later.' },
            429
          );
        }
        const body = await readJsonBody(request);
        if (!body) return jsonResponse({ error: 'Invalid JSON request body.' }, 400);

        if (typeof body.website === 'string' && body.website.trim().length > 0) {
          return jsonResponse({ ok: true });
        }

        const name = cleanString(body.name, 120);
        const email = cleanString(body.email, 180);
        const projectType = cleanString(body.projectType, 100);
        const message = cleanString(body.message, 3000);
        const privacyConsent = body.privacyConsent === true;

        if (!name || name.length < 2) {
          return jsonResponse({ error: 'Please enter your full name.' }, 400);
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
          return jsonResponse({ error: 'Please provide a valid email address.' }, 400);
        }
        if (!projectType) {
          return jsonResponse({ error: 'Please select a project or service type.' }, 400);
        }
        if (!message || message.length < 15) {
          return jsonResponse(
            { error: 'Please share at least a brief description of your project (15+ characters).' },
            400
          );
        }
        if (!privacyConsent) {
          return jsonResponse({ error: 'Please confirm privacy consent before submitting your enquiry.' }, 400);
        }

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
        await insertEnquiry(env.DB, record);
        return jsonResponse(
          { ok: true, enquiryId: record.id, message: 'Your enquiry has been received by Vashiv Digital.' },
          201
        );
      }

      // Admin Auth State
      if (pathname === '/api/admin/auth-state' && method === 'GET') {
        const envPassword = getEnvAdminPassword(env);
        const storedHash = await getMeta(env.DB, 'admin_password_hash');
        const storedEmail = await getMeta(env.DB, 'admin_email');
        const envOverride = envPassword.length > 0;
        const configured = envOverride || Boolean(storedHash);
        const secret = await getOrCreateSessionSecret(env.DB, env.SESSION_SECRET);
        const check = await verifyAdminToken(request.headers.get('authorization'), secret);
        const isAuthed = check.valid && check.jti ? !(await isTokenRevoked(env.DB, check.jti)) : false;

        return jsonResponse({
          configured,
          envOverride,
          envEmailRequired: getEnvAdminEmail(env).length > 0,
          authenticated: isAuthed,
          adminEmail: isAuthed ? check.email || storedEmail || 'admin' : null,
        });
      }

      // One-time admin account setup (locked once claimed or when ADMIN_PASSWORD is set)
      if (pathname === '/api/admin/setup' && method === 'POST') {
        const ip = getClientIp(request);
        if (!(await checkRateLimit(env.DB, `admin-setup:${ip}`, 10, 15 * 60 * 1000))) {
          return jsonResponse({ error: 'Too many attempts. Please wait and try again.' }, 429);
        }
        const existingHash = await getMeta(env.DB, 'admin_password_hash');
        if (getEnvAdminPassword(env).length > 0 || existingHash) {
          return jsonResponse({ error: 'Administrator credentials are already configured.' }, 409);
        }

        const body = await readJsonBody(request);
        if (!body) return jsonResponse({ error: 'Invalid JSON request body.' }, 400);

        const email = cleanString(body.email, 160).toLowerCase();
        const password = typeof body.password === 'string' ? body.password : '';
        const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

        if (!email || email.length < 3) {
          return jsonResponse({ error: 'Please enter an administrator email or username (3+ characters).' }, 400);
        }
        if (password.length < 10 || password.length > 128) {
          return jsonResponse({ error: 'Administrator password must be between 10 and 128 characters.' }, 400);
        }
        if (password !== confirmPassword) {
          return jsonResponse({ error: 'Passwords do not match.' }, 400);
        }

        const hash = await hashPasswordPbkdf2(password);
        await setMeta(env.DB, 'admin_email', email);
        await setMeta(env.DB, 'admin_password_hash', hash);

        const secret = await getOrCreateSessionSecret(env.DB, env.SESSION_SECRET);
        const token = await issueAdminToken(email, secret);
        return jsonResponse({ token, configured: true, envOverride: false, adminEmail: email }, 201);
      }

      // Admin login (email/username + password)
      if (pathname === '/api/admin/login' && method === 'POST') {
        const ip = getClientIp(request);
        if (!(await checkRateLimit(env.DB, `admin-login:${ip}`, 10, 15 * 60 * 1000))) {
          return jsonResponse({ error: 'Too many sign-in attempts. Please wait 15 minutes.' }, 429);
        }
        const body = await readJsonBody(request);
        if (!body) return jsonResponse({ error: 'Invalid JSON request body.' }, 400);

        const emailInput = cleanString(body.email, 160).toLowerCase();
        const password = typeof body.password === 'string' ? body.password : '';
        if (!password) {
          return jsonResponse({ error: 'Password is required.' }, 400);
        }

        const envPassword = getEnvAdminPassword(env);
        const envEmail = getEnvAdminEmail(env);
        const storedHash = await getMeta(env.DB, 'admin_password_hash');
        const storedEmail = (await getMeta(env.DB, 'admin_email'))?.toLowerCase() || '';

        let ok = false;
        let resolvedEmail = emailInput || 'admin';

        if (envPassword.length > 0) {
          const pwOk = await timingSafeStringMatch(password, envPassword);
          const emailOk = !envEmail || (await timingSafeStringMatch(emailInput, envEmail));
          ok = pwOk && emailOk;
          if (envEmail) resolvedEmail = envEmail;
        } else if (storedHash) {
          const pwOk = await verifyPasswordPbkdf2(password, storedHash);
          const emailOk = !storedEmail || (await timingSafeStringMatch(emailInput, storedEmail));
          ok = pwOk && emailOk;
          if (storedEmail) resolvedEmail = storedEmail;
        } else {
          return jsonResponse({ error: 'Admin account has not been set up yet.' }, 409);
        }

        if (!ok) {
          return jsonResponse({ error: 'Invalid administrator email/username or password.' }, 401);
        }

        const secret = await getOrCreateSessionSecret(env.DB, env.SESSION_SECRET);
        const token = await issueAdminToken(resolvedEmail, secret);
        return jsonResponse({ token, authenticated: true, adminEmail: resolvedEmail });
      }

      // Admin logout (durable revocation in D1)
      if (pathname === '/api/admin/logout' && method === 'POST') {
        const secret = await getOrCreateSessionSecret(env.DB, env.SESSION_SECRET);
        const check = await verifyAdminToken(request.headers.get('authorization'), secret);
        if (check.jti && check.exp) {
          await revokeToken(env.DB, check.jti, check.exp);
        }
        return jsonResponse({ ok: true });
      }

      // All routes below require verified Admin authentication.
      if (pathname.startsWith('/api/admin/')) {
        const auth = await requireAdmin(request, env);
        if (!auth.ok) return auth.response;

        // Streaming binary APK upload -> R2_APKS with structure/signature verification & incremental SHA-256
        if (pathname === '/api/admin/upload-apk' && method === 'POST') {
          const rawOriginal = decodeHeaderText(request.headers.get('x-apk-filename') || 'release.apk', 120);
          if (!/\.apk$/i.test(rawOriginal)) {
            return jsonResponse({ error: 'Only Android package (.apk) files are accepted.' }, 400);
          }

          const appId = (request.headers.get('x-app-id') || '').trim();
          const version = decodeHeaderText(request.headers.get('x-apk-version'), 40);
          const minAndroid = decodeHeaderText(request.headers.get('x-apk-min-android'), 40);
          const notes = decodeHeaderText(request.headers.get('x-apk-notes'), 2000);
          const publishDownload = (request.headers.get('x-apk-enable-download') || '').trim() === 'true';
          const releaseDate = new Date().toISOString().slice(0, 10);

          const safeFilename = `${crypto.randomUUID()}.apk`;
          const sanitizedOriginal = rawOriginal.replace(/[^a-zA-Z0-9._-]/g, '_');

          const result = await streamAndVerifyApkToR2(env.R2_APKS, safeFilename, request.body, sanitizedOriginal);
          if (!result.ok) {
            return jsonResponse({ error: result.error }, result.status);
          }

          const formattedSize = formatBytes(result.byteSize);
          const linkedApp = appId ? await getAppById(env.DB, appId) : null;
          const resolvedVersion =
            version || (linkedApp && linkedApp.version !== 'Not yet released' ? linkedApp.version : '1.0.0');

          const storedRecord: StoredApkRecord = {
            id: `apk-${crypto.randomUUID()}`,
            filename: safeFilename,
            originalName: sanitizedOriginal,
            appId: linkedApp?.id || null,
            appName: linkedApp?.name || null,
            version: resolvedVersion,
            byteSize: result.byteSize,
            formattedSize,
            sha256: result.sha256,
            uploadedAt: new Date().toISOString(),
          };

          await insertStoredApk(env.DB, storedRecord);

          let updatedApp: AppRecord | null = null;
          if (linkedApp) {
            const downloadRoute = `/api/downloads/${encodeURIComponent(linkedApp.slug)}/${encodeURIComponent(resolvedVersion)}`;
            const relEntry: ReleaseEntry = {
              id: `rel-${crypto.randomUUID()}`,
              version: resolvedVersion,
              releaseDate,
              fileSize: formattedSize,
              minAndroid: minAndroid || (linkedApp.minAndroid !== 'To be announced' ? linkedApp.minAndroid : undefined),
              sha256: result.sha256,
              apkUrl: downloadRoute,
              storedApkFilename: safeFilename,
              notes: notes || `Uploaded signed APK package (${formattedSize}).`,
              isCurrent: true,
            };
            updatedApp = await addRelease(env.DB, linkedApp.id, relEntry, true, {
              version: resolvedVersion,
              lastUpdated: releaseDate,
              apkSize: formattedSize,
              minAndroid: minAndroid || linkedApp.minAndroid,
              sha256: result.sha256,
              apkUrl: downloadRoute,
              storedApkFilename: safeFilename,
              downloadAvailable: publishDownload ? true : linkedApp.downloadAvailable,
              releaseStatus:
                publishDownload && linkedApp.releaseStatus !== 'Available on Google Play'
                  ? 'Official APK Available'
                  : linkedApp.releaseStatus,
            });
          }

          return jsonResponse({ apk: storedRecord, app: updatedApp }, 201);
        }

        // Image upload -> R2_ASSETS (PNG/JPEG/WebP only, magic-byte verified)
        if (pathname === '/api/admin/upload' && method === 'POST') {
          const body = await readJsonBody(request);
          if (!body) return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
          const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';
          const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
          if (!match) {
            return jsonResponse({ error: 'Only PNG, JPEG, or WebP image uploads are accepted.' }, 400);
          }
          const bytes = base64ToBytes(match[2]);
          if (!bytes || bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
            return jsonResponse({ error: 'Image file must be under 4 MB.' }, 400);
          }
          const detected = detectImageType(bytes);
          if (!detected) {
            return jsonResponse(
              { error: 'Uploaded file signature does not match a valid PNG, JPEG, or WebP image.' },
              400
            );
          }
          const filename = `${crypto.randomUUID()}${detected.ext}`;
          await env.R2_ASSETS.put(filename, bytes, {
            httpMetadata: {
              contentType: detected.mime,
              cacheControl: 'public, max-age=86400',
            },
          });
          return jsonResponse({ url: `/uploads/${filename}` }, 201);
        }

        // Dashboard summary
        if (pathname === '/api/admin/overview' && method === 'GET') {
          const [apps, apks, aabBackups, enquiries] = await Promise.all([
            getAllApps(env.DB, false),
            listStoredApks(env.DB),
            listAabBackups(env.DB),
            listEnquiries(env.DB),
          ]);
          return jsonResponse({
            totalApps: apps.length,
            publishedApps: apps.filter((a) => a.published).length,
            draftApps: apps.filter((a) => !a.published).length,
            apkReadyApps: apps.filter((a) => a.downloadAvailable && (a.apkUrl || a.storedApkFilename)).length,
            playStoreApps: apps.filter((a) => Boolean(a.playStoreUrl)).length,
            totalDownloads: apps.reduce((sum, a) => sum + (a.downloadCount || 0), 0),
            storedApksCount: apks.length,
            aabBackupsCount: aabBackups.length,
            newEnquiries: enquiries.filter((e) => e.status === 'New').length,
            totalEnquiries: enquiries.length,
            storageMode: 'cloudflare-workers (D1 · R2_APKS · R2_ASSETS)',
            envOverride: getEnvAdminPassword(env).length > 0,
          });
        }

        // Private AAB Backup Vault (Super Admin only — NEVER exposed publicly)
        if (pathname === '/api/admin/aab-vault' && method === 'GET') {
          const backups = await listAabBackups(env.DB);
          const totalBytes = backups.reduce((sum, b) => sum + b.byteSize, 0);
          return jsonResponse({
            backups,
            summary: {
              totalBackups: backups.length,
              totalBytes,
              formattedTotalSize: formatBytes(totalBytes),
              maxSingleUploadBytes: MAX_SINGLE_AAB_BYTES,
              maxMultipartUploadBytes: MAX_AAB_BYTES,
              partSizeBytes: R2_PART_SIZE_BYTES,
              storageBackend: 'cloudflare-r2-private (R2_APKS · aab-vault/)',
            },
          });
        }

        // Direct streaming binary AAB upload -> R2_APKS (aab-vault/<uuid>.aab)
        if (pathname === '/api/admin/aab-vault' && method === 'POST') {
          const rawOriginal = decodeHeaderText(request.headers.get('x-aab-filename') || '', 160);
          if (!rawOriginal || !/\.aab$/i.test(rawOriginal)) {
            return jsonResponse({ error: 'Only signed Android App Bundle (.aab) files are accepted.' }, 400);
          }

          const appName = decodeHeaderText(request.headers.get('x-aab-app-name'), 100);
          const packageId = decodeHeaderText(request.headers.get('x-aab-package-id'), 150);
          const versionName = decodeHeaderText(request.headers.get('x-aab-version-name'), 40);
          const versionCode = parseVersionCode(request.headers.get('x-aab-version-code'));
          const appIdRaw = decodeHeaderText(request.headers.get('x-aab-app-id'), 80);
          const notes = decodeHeaderText(request.headers.get('x-aab-notes'), 2000);

          if (!appName) {
            return jsonResponse({ error: 'Application name is required.' }, 400);
          }
          if (!isValidAndroidPackageId(packageId)) {
            return jsonResponse(
              { error: 'Provide a valid Android applicationId (e.g. com.vashivdigital.familyledger).' },
              400
            );
          }
          if (!isValidVersionName(versionName)) {
            return jsonResponse({ error: 'Provide a valid version name (e.g. 1.0 or 1.0.2).' }, 400);
          }
          if (versionCode === null) {
            return jsonResponse({ error: 'Version code must be a positive integer.' }, 400);
          }

          const linkedApp = appIdRaw ? await getAppById(env.DB, appIdRaw) : null;
          const safeOriginal = sanitizeOriginalAabFilename(rawOriginal);
          const r2ObjectKey = `${AAB_VAULT_PREFIX}${crypto.randomUUID()}.aab`;

          const result = await streamAndVerifyAabToR2(env.R2_APKS, r2ObjectKey, request.body, safeOriginal, {
            packageId,
            versionName,
            versionCode,
            uploadedBy: auth.email,
          });
          if (!result.ok) {
            return jsonResponse({ error: result.error }, result.status);
          }

          const backup: AabBackupRecord = {
            id: `aab-${crypto.randomUUID()}`,
            appId: linkedApp?.id || null,
            appName,
            packageId,
            versionName,
            versionCode,
            originalFilename: safeOriginal,
            r2ObjectKey,
            byteSize: result.byteSize,
            formattedSize: formatBytes(result.byteSize),
            sha256: result.sha256,
            signedVerified: result.signedVerified,
            bundleVerified: result.bundleVerified,
            notes,
            uploadedBy: auth.email,
            uploadedAt: new Date().toISOString(),
          };
          await insertAabBackup(env.DB, backup);
          return jsonResponse({ backup }, 201);
        }

        // Start chunked multipart upload for large .aab files (up to 250 MB)
        if (pathname === '/api/admin/aab-vault/multipart/start' && method === 'POST') {
          const body = await readJsonBody(request);
          if (!body) return jsonResponse({ error: 'Invalid JSON request body.' }, 400);

          const rawOriginal = cleanString(body.originalFilename, 160);
          if (!rawOriginal || !/\.aab$/i.test(rawOriginal)) {
            return jsonResponse({ error: 'Only signed Android App Bundle (.aab) files are accepted.' }, 400);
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

          if (!appName || !isValidAndroidPackageId(packageId) || !isValidVersionName(versionName) || versionCode === null) {
            return jsonResponse(
              { error: 'Valid app name, package ID, version name, and positive integer version code are required.' },
              400
            );
          }
          if (totalBytes < 64 || totalBytes > MAX_AAB_BYTES) {
            return jsonResponse(
              { error: `File size must be between 64 bytes and ${Math.round(MAX_AAB_BYTES / (1024 * 1024))} MB.` },
              400
            );
          }

          const linkedApp = appIdRaw ? await getAppById(env.DB, appIdRaw) : null;
          const safeOriginal = sanitizeOriginalAabFilename(rawOriginal);
          const r2ObjectKey = `${AAB_VAULT_PREFIX}${crypto.randomUUID()}.aab`;
          const sessionId = `aabup-${crypto.randomUUID()}`;

          const multipart = await env.R2_APKS.createMultipartUpload(r2ObjectKey, {
            httpMetadata: { contentType: 'application/octet-stream' },
            customMetadata: {
              kind: 'aab-backup',
              originalName: safeOriginal,
              packageId,
              versionName,
              versionCode: String(versionCode),
              uploadedBy: auth.email,
            },
          });

          await createAabUploadSession(env.DB, {
            id: sessionId,
            r2UploadId: multipart.uploadId,
            r2ObjectKey,
            originalFilename: safeOriginal,
            appId: linkedApp?.id || null,
            appName,
            packageId,
            versionName,
            versionCode,
            notes,
            totalBytes,
            parts: [],
            uploadedBy: auth.email,
            createdAt: new Date().toISOString(),
            expiresAt: Date.now() + 1000 * 60 * 60 * 2, // 2 hours
          });

          return jsonResponse({ uploadId: sessionId, partSizeBytes: R2_PART_SIZE_BYTES }, 201);
        }

        // Upload single chunk of a multipart AAB upload
        const aabPartMatch = /^\/api\/admin\/aab-vault\/multipart\/([^/]+)\/part\/(\d+)$/.exec(pathname);
        if (aabPartMatch && method === 'PUT') {
          const uploadId = decodeURIComponent(aabPartMatch[1]);
          const partNumber = Number.parseInt(aabPartMatch[2], 10);
          if (!Number.isInteger(partNumber) || partNumber < 1 || partNumber > 1000) {
            return jsonResponse({ error: 'Invalid part number.' }, 400);
          }

          const session = await getAabUploadSession(env.DB, uploadId);
          if (!session || Date.now() > session.expiresAt) {
            return jsonResponse({ error: 'Upload session not found or expired.' }, 404);
          }
          if (session.uploadedBy !== auth.email) {
            return jsonResponse({ error: 'Upload session belongs to a different administrator.' }, 403);
          }

          const partBytes = new Uint8Array(await request.arrayBuffer());
          if (partBytes.length === 0 || partBytes.length > MAX_AAB_PART_BYTES) {
            return jsonResponse(
              { error: `Part size must be between 1 byte and ${Math.round(MAX_AAB_PART_BYTES / (1024 * 1024))} MB.` },
              400
            );
          }

          const uploadedSoFar = session.parts
            .filter((p) => p.partNumber !== partNumber)
            .reduce((sum, p) => sum + p.byteSize, 0);
          if (uploadedSoFar + partBytes.length > MAX_AAB_BYTES) {
            return jsonResponse({ error: 'Combined upload exceeds maximum vault file size.' }, 413);
          }

          const multipart = env.R2_APKS.resumeMultipartUpload(session.r2ObjectKey, session.r2UploadId);
          const part = await multipart.uploadPart(partNumber, partBytes);
          const nextParts = [
            ...session.parts.filter((p) => p.partNumber !== partNumber),
            { partNumber, etag: part.etag, byteSize: partBytes.length },
          ].sort((a, b) => a.partNumber - b.partNumber);
          await updateAabUploadSessionParts(env.DB, session.id, nextParts);
          return jsonResponse({ ok: true, partNumber, byteSize: partBytes.length });
        }

        // Complete multipart AAB upload + run full server-side verification
        const aabCompleteMatch = /^\/api\/admin\/aab-vault\/multipart\/([^/]+)\/complete$/.exec(pathname);
        if (aabCompleteMatch && method === 'POST') {
          const uploadId = decodeURIComponent(aabCompleteMatch[1]);
          const session = await getAabUploadSession(env.DB, uploadId);
          if (!session || Date.now() > session.expiresAt) {
            return jsonResponse({ error: 'Upload session not found or expired.' }, 404);
          }
          if (session.uploadedBy !== auth.email) {
            return jsonResponse({ error: 'Upload session belongs to a different administrator.' }, 403);
          }
          if (session.parts.length === 0) {
            return jsonResponse({ error: 'No uploaded parts found for this session.' }, 400);
          }

          const multipart = env.R2_APKS.resumeMultipartUpload(session.r2ObjectKey, session.r2UploadId);
          try {
            await multipart.complete(
              session.parts
                .slice()
                .sort((a, b) => a.partNumber - b.partNumber)
                .map((p) => ({ partNumber: p.partNumber, etag: p.etag }))
            );
          } catch (err) {
            await multipart.abort().catch(() => {});
            await deleteAabUploadSession(env.DB, session.id);
            return jsonResponse(
              { error: err instanceof Error ? `Failed to assemble AAB parts: ${err.message}` : 'Failed to assemble AAB parts.' },
              400
            );
          }

          const verified = await verifyCompletedAabInR2(env.R2_APKS, session.r2ObjectKey);
          await deleteAabUploadSession(env.DB, session.id);
          if (!verified.ok) {
            return jsonResponse({ error: verified.error }, verified.status);
          }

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
          await insertAabBackup(env.DB, backup);
          return jsonResponse({ backup }, 201);
        }

        // Abort multipart AAB upload
        const aabAbortMatch = /^\/api\/admin\/aab-vault\/multipart\/([^/]+)$/.exec(pathname);
        if (aabAbortMatch && method === 'DELETE') {
          const uploadId = decodeURIComponent(aabAbortMatch[1]);
          const session = await getAabUploadSession(env.DB, uploadId);
          if (!session) return jsonResponse({ ok: true });
          if (session.uploadedBy !== auth.email) {
            return jsonResponse({ error: 'Upload session belongs to a different administrator.' }, 403);
          }
          const multipart = env.R2_APKS.resumeMultipartUpload(session.r2ObjectKey, session.r2UploadId);
          await multipart.abort().catch(() => {});
          await deleteAabUploadSession(env.DB, session.id);
          return jsonResponse({ ok: true });
        }

        // Authenticated private AAB download — streams directly from R2_APKS (no public URL ever exposed)
        const aabDownloadMatch = /^\/api\/admin\/aab-vault\/([^/]+)\/download$/.exec(pathname);
        if (aabDownloadMatch && method === 'GET') {
          const id = decodeURIComponent(aabDownloadMatch[1]);
          const backup = await getAabBackupById(env.DB, id);
          if (!backup || !isValidAabObjectKey(backup.r2ObjectKey)) {
            return jsonResponse({ error: 'AAB backup record not found.' }, 404);
          }
          const obj = await env.R2_APKS.get(backup.r2ObjectKey);
          if (!obj) {
            return jsonResponse({ error: 'AAB binary was not found in private R2 storage.' }, 404);
          }
          const safeName = buildSafeAabDownloadFilename(
            backup.packageId,
            backup.versionName,
            backup.versionCode
          );
          const headers = new Headers(SECURITY_HEADERS);
          headers.set('Content-Type', 'application/octet-stream');
          headers.set('Content-Disposition', `attachment; filename="${safeName}"`);
          headers.set('Cache-Control', 'no-store, private');
          headers.set('X-Aab-Sha256', backup.sha256);
          if (obj.size > 0) headers.set('Content-Length', String(obj.size));
          return new Response(obj.body, { status: 200, headers });
        }

        // Delete private AAB backup record + R2 object
        const aabDeleteMatch = /^\/api\/admin\/aab-vault\/([^/]+)$/.exec(pathname);
        if (aabDeleteMatch && method === 'DELETE') {
          const id = decodeURIComponent(aabDeleteMatch[1]);
          const res = await deleteAabBackup(env.DB, id);
          if (!res.deleted) return jsonResponse({ error: 'AAB backup record not found.' }, 404);
          if (res.r2ObjectKey && isValidAabObjectKey(res.r2ObjectKey)) {
            await env.R2_APKS.delete(res.r2ObjectKey);
          }
          return jsonResponse({ ok: true });
        }

        // Stored APK list & delete
        if (pathname === '/api/admin/apks' && method === 'GET') {
          return jsonResponse({ apks: await listStoredApks(env.DB) });
        }

        const apkDeleteMatch = /^\/api\/admin\/apks\/([^/]+)$/.exec(pathname);
        if (apkDeleteMatch && method === 'DELETE') {
          const id = decodeURIComponent(apkDeleteMatch[1]);
          const res = await deleteStoredApk(env.DB, id);
          if (!res.deleted) return jsonResponse({ error: 'Stored APK record not found.' }, 404);
          if (res.filename && isValidStoredApkFilename(res.filename)) {
            await env.R2_APKS.delete(res.filename);
          }
          return jsonResponse({ ok: true });
        }

        // Admin apps CRUD
        if (pathname === '/api/admin/apps' && method === 'GET') {
          return jsonResponse({ apps: await getAllApps(env.DB, false) });
        }

        if (pathname === '/api/admin/apps' && method === 'POST') {
          const body = await readJsonBody(request);
          if (!body) return jsonResponse({ error: 'Invalid JSON request body.' }, 400);

          const name = cleanString(body.name, 80);
          const slug = cleanString(body.slug, 64).toLowerCase();
          const category = cleanString(body.category, 80) || 'Android Application';

          if (!name || !isValidSlug(slug)) {
            return jsonResponse(
              { error: 'Provide a valid app name and URL slug (lowercase letters, numbers, hyphens).' },
              400
            );
          }

          if (await getAppBySlug(env.DB, slug, true)) {
            return jsonResponse({ error: 'An application with this slug already exists.' }, 409);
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
            return jsonResponse(
              { error: 'URLs must use valid https:// or http:// schemes (or approved local asset paths).' },
              400
            );
          }
          if (!isValidSha256(sha256)) {
            return jsonResponse({ error: 'SHA-256 checksum must be exactly 64 hexadecimal characters.' }, 400);
          }

          const status = VALID_STATUSES.includes(body.releaseStatus as ReleaseStatus)
            ? (body.releaseStatus as ReleaseStatus)
            : 'Coming Soon';
          const storedApkFilename =
            typeof body.storedApkFilename === 'string' && isValidStoredApkFilename(body.storedApkFilename)
              ? body.storedApkFilename
              : undefined;
          const version = cleanString(body.version, 40) || 'Not yet released';
          const normalizedApkUrl = storedApkFilename
            ? `/api/downloads/${encodeURIComponent(slug)}/${encodeURIComponent(version !== 'Not yet released' ? version : '1.0.0')}`
            : apkUrl;

          const newApp: AppRecord = {
            id: `app-${crypto.randomUUID()}`,
            slug,
            name,
            tagline: cleanString(body.tagline, 180) || `${name} by Vashiv Digital.`,
            category,
            shortDescription:
              cleanString(body.shortDescription, 400) || `${name} is under active planning at Vashiv Digital.`,
            fullDescription: cleanString(body.fullDescription, 3000) || cleanString(body.shortDescription, 400),
            iconUrl,
            screenshots: cleanStringArray(body.screenshots, 12, 500).filter((u) => isSafeMediaOrLinkUrl(u, true)),
            features: cleanStringArray(body.features, 20, 160),
            languages: cleanStringArray(body.languages, 10, 40).length
              ? cleanStringArray(body.languages, 10, 40)
              : ['English'],
            technologies: cleanStringArray(body.technologies, 16, 60),
            backendArchitecture: cleanString(body.backendArchitecture, 800) || 'Independent application architecture.',
            releaseStatus: status,
            version,
            lastUpdated: cleanString(body.lastUpdated, 40) || 'Not yet published',
            minAndroid: cleanString(body.minAndroid, 40) || 'To be announced',
            apkSize: cleanString(body.apkSize, 40) || 'Not yet packaged',
            apkUrl: normalizedApkUrl,
            storedApkFilename,
            sha256,
            playStoreUrl,
            packageId: cleanString(body.packageId, 120),
            featured: Boolean(body.featured),
            published: body.published !== false,
            downloadAvailable: Boolean(body.downloadAvailable && (normalizedApkUrl || storedApkFilename)),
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
              releaseDate:
                newApp.lastUpdated !== 'Not yet published'
                  ? newApp.lastUpdated
                  : new Date().toISOString().slice(0, 10),
              fileSize: newApp.apkSize !== 'Not yet packaged' ? newApp.apkSize : undefined,
              minAndroid: newApp.minAndroid !== 'To be announced' ? newApp.minAndroid : undefined,
              sha256: sha256 || undefined,
              apkUrl: normalizedApkUrl || undefined,
              storedApkFilename,
              notes: initialNotes,
              isCurrent: true,
            });
          }

          const created = await createApp(env.DB, newApp);
          return jsonResponse({ app: created }, 201);
        }

        const appIdMatch = /^\/api\/admin\/apps\/([^/]+)$/.exec(pathname);
        if (appIdMatch && method === 'PUT') {
          const id = decodeURIComponent(appIdMatch[1]);
          const existing = await getAppById(env.DB, id);
          if (!existing) return jsonResponse({ error: 'Application not found.' }, 404);

          const body = await readJsonBody(request);
          if (!body) return jsonResponse({ error: 'Invalid JSON request body.' }, 400);

          const iconUrl = body.iconUrl !== undefined ? cleanString(body.iconUrl, 500) : existing.iconUrl;
          const playStoreUrl =
            body.playStoreUrl !== undefined ? cleanString(body.playStoreUrl, 500) : existing.playStoreUrl;
          const apkUrl = body.apkUrl !== undefined ? cleanString(body.apkUrl, 500) : existing.apkUrl;
          const sha256 = body.sha256 !== undefined ? cleanString(body.sha256, 64) : existing.sha256;

          if (
            !isSafeMediaOrLinkUrl(iconUrl, true) ||
            !isSafeMediaOrLinkUrl(playStoreUrl, false) ||
            !isSafeMediaOrLinkUrl(apkUrl, true)
          ) {
            return jsonResponse({ error: 'One or more URLs contain an invalid protocol or path.' }, 400);
          }
          if (!isValidSha256(sha256)) {
            return jsonResponse({ error: 'SHA-256 checksum must be 64 hexadecimal characters (or empty).' }, 400);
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
              body.shortDescription !== undefined
                ? cleanString(body.shortDescription, 400)
                : existing.shortDescription,
            fullDescription:
              body.fullDescription !== undefined
                ? cleanString(body.fullDescription, 3000)
                : existing.fullDescription,
            iconUrl,
            screenshots,
            features: body.features !== undefined ? cleanStringArray(body.features, 20, 160) : existing.features,
            languages: body.languages !== undefined ? cleanStringArray(body.languages, 10, 40) : existing.languages,
            technologies:
              body.technologies !== undefined
                ? cleanStringArray(body.technologies, 16, 60)
                : existing.technologies,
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

          return jsonResponse({ app: await updateApp(env.DB, updated) });
        }

        if (appIdMatch && method === 'DELETE') {
          const id = decodeURIComponent(appIdMatch[1]);
          const res = await deleteApp(env.DB, id);
          if (!res.deleted) return jsonResponse({ error: 'Application not found.' }, 404);
          // Clean up linked APK binaries from R2_APKS so no orphan objects remain.
          await Promise.all(
            res.apkFilenames
              .filter((f) => isValidStoredApkFilename(f))
              .map((f) => env.R2_APKS.delete(f).catch(() => {}))
          );
          return jsonResponse({ ok: true });
        }

        // Add release notes entry
        const addRelMatch = /^\/api\/admin\/apps\/([^/]+)\/releases$/.exec(pathname);
        if (addRelMatch && method === 'POST') {
          const appId = decodeURIComponent(addRelMatch[1]);
          const existing = await getAppById(env.DB, appId);
          if (!existing) return jsonResponse({ error: 'Application not found.' }, 404);

          const body = await readJsonBody(request);
          if (!body) return jsonResponse({ error: 'Invalid JSON request body.' }, 400);

          const version = cleanString(body.version, 40);
          const releaseDate = cleanString(body.releaseDate, 40) || new Date().toISOString().slice(0, 10);
          const notes = cleanString(body.notes, 2000);
          const apkUrl = cleanString(body.apkUrl, 500);
          const sha256 = cleanString(body.sha256, 64);
          const fileSize = cleanString(body.fileSize, 40);
          const minAndroid = cleanString(body.minAndroid, 40);
          const setAsCurrent = body.isCurrent !== false;

          if (!version || !notes) {
            return jsonResponse({ error: 'Release version and release notes are required.' }, 400);
          }
          if (apkUrl && !isSafeMediaOrLinkUrl(apkUrl, true)) {
            return jsonResponse({ error: 'APK URL must be a valid https:// or http:// address.' }, 400);
          }
          if (!isValidSha256(sha256)) {
            return jsonResponse({ error: 'SHA-256 checksum must be 64 hexadecimal characters.' }, 400);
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

          const updatedApp = await addRelease(env.DB, appId, entry, setAsCurrent, {
            version,
            lastUpdated: releaseDate,
            apkSize: fileSize || undefined,
            minAndroid: minAndroid || undefined,
            sha256: sha256 || undefined,
            apkUrl: apkUrl || undefined,
            downloadAvailable: apkUrl ? true : undefined,
          });
          return jsonResponse({ app: updatedApp, release: entry }, 201);
        }

        // Promote release entry
        const actRelMatch = /^\/api\/admin\/apps\/([^/]+)\/releases\/([^/]+)\/activate$/.exec(pathname);
        if (actRelMatch && method === 'POST') {
          const updated = await activateRelease(
            env.DB,
            decodeURIComponent(actRelMatch[1]),
            decodeURIComponent(actRelMatch[2])
          );
          if (!updated) return jsonResponse({ error: 'Application or release entry not found.' }, 404);
          return jsonResponse({ app: updated });
        }

        // Delete release entry
        const delRelMatch = /^\/api\/admin\/apps\/([^/]+)\/releases\/([^/]+)$/.exec(pathname);
        if (delRelMatch && method === 'DELETE') {
          const updated = await deleteRelease(
            env.DB,
            decodeURIComponent(delRelMatch[1]),
            decodeURIComponent(delRelMatch[2])
          );
          if (!updated) return jsonResponse({ error: 'Application not found.' }, 404);
          return jsonResponse({ app: updated });
        }

        // Settings
        if (pathname === '/api/admin/settings' && method === 'GET') {
          return jsonResponse({ settings: await getSettings(env.DB) });
        }

        if (pathname === '/api/admin/settings' && method === 'PUT') {
          const body = await readJsonBody(request);
          if (!body) return jsonResponse({ error: 'Invalid JSON request body.' }, 400);

          const socialFields = ['socialGithub', 'socialLinkedin', 'socialX', 'socialYoutube'] as const;
          for (const key of socialFields) {
            const val = cleanString(body[key], 300);
            if (val && !isSafeMediaOrLinkUrl(val, false)) {
              return jsonResponse({ error: `Invalid URL format for ${key}. Use https:// or http://.` }, 400);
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
          return jsonResponse({ settings: await saveSettings(env.DB, nextSettings) });
        }

        // Enquiries
        if (pathname === '/api/admin/enquiries' && method === 'GET') {
          return jsonResponse({ enquiries: await listEnquiries(env.DB) });
        }

        const enqMatch = /^\/api\/admin\/enquiries\/([^/]+)$/.exec(pathname);
        if (enqMatch && method === 'PATCH') {
          const body = await readJsonBody(request);
          if (!body) return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
          const status = body.status as EnquiryStatus;
          if (!VALID_ENQUIRY_STATUSES.includes(status)) {
            return jsonResponse({ error: 'Invalid enquiry status.' }, 400);
          }
          const updated = await updateEnquiryStatus(env.DB, decodeURIComponent(enqMatch[1]), status);
          if (!updated) return jsonResponse({ error: 'Enquiry not found.' }, 404);
          return jsonResponse({ enquiry: updated });
        }

        // Export JSON backup (excludes secrets & password hash)
        if (pathname === '/api/admin/export' && method === 'GET') {
          const [settings, apps, storedApks, aabBackups, enquiries] = await Promise.all([
            getSettings(env.DB),
            getAllApps(env.DB, false),
            listStoredApks(env.DB),
            listAabBackups(env.DB),
            listEnquiries(env.DB),
          ]);
          return jsonResponse({
            schemaVersion: 3,
            storageBackend: 'cloudflare-d1-r2',
            exportedAt: new Date().toISOString(),
            settings,
            apps,
            storedApks,
            aabBackups,
            enquiriesCount: enquiries.length,
          });
        }

        return jsonResponse({ error: 'Admin API endpoint not found.' }, 404);
      }

      return jsonResponse({ error: 'API endpoint not found.' }, 404);
    } catch (err) {
      console.error('Worker request error:', err);
      return jsonResponse({ error: 'Internal server error.' }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
