import { TOKEN_TTL_MS } from './types.ts';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) return new Uint8Array(0);
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    const byte = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(byte)) return new Uint8Array(0);
    out[i] = byte;
  }
  return out;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLen));
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

export function base64ToBytes(b64: string): Uint8Array | null {
  try {
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

export function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function timingSafeStringMatch(a: string, b: string): Promise<boolean> {
  const digestA = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(a)));
  const digestB = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(b)));
  return timingSafeEqualBytes(digestA, digestB);
}

const PBKDF2_ITERATIONS = 100_000;

export async function hashPasswordPbkdf2(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(bits))}`;
}

export async function verifyPasswordPbkdf2(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = Number.parseInt(parts[1], 10);
  if (!Number.isFinite(iterations) || iterations < 10_000 || iterations > 200_000) return false;
  const salt = hexToBytes(parts[2]);
  const expected = hexToBytes(parts[3]);
  if (salt.length < 8 || expected.length !== 32) return false;

  try {
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const derived = new Uint8Array(
      await crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
        keyMaterial,
        256
      )
    );
    return timingSafeEqualBytes(derived, expected);
  } catch {
    return false;
  }
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function issueAdminToken(email: string, secret: string): Promise<string> {
  const jti = crypto.randomUUID();
  const exp = Date.now() + TOKEN_TTL_MS;
  const payloadBytes = encoder.encode(JSON.stringify({ sub: 'admin', email, jti, exp }));
  const payload = base64UrlEncode(payloadBytes);
  const key = await importHmacKey(secret);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(payload)));
  return `v1.${payload}.${base64UrlEncode(sig)}`;
}

export async function verifyAdminToken(
  authHeader: string | null,
  secret: string
): Promise<{ valid: boolean; jti?: string; email?: string; exp?: number }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return { valid: false };
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return { valid: false };
  const [, payload, sig] = parts;
  if (!payload || !sig) return { valid: false };

  const sigBytes = base64UrlDecode(sig);
  if (!sigBytes) return { valid: false };

  const key = await importHmacKey(secret);
  const expectedSig = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(payload)));
  if (!timingSafeEqualBytes(sigBytes, expectedSig)) return { valid: false };

  const payloadBytes = base64UrlDecode(payload);
  if (!payloadBytes) return { valid: false };

  try {
    const decoded = JSON.parse(decoder.decode(payloadBytes)) as {
      sub?: string;
      email?: string;
      jti?: string;
      exp?: number;
    };
    if (decoded.sub !== 'admin' || !decoded.jti || typeof decoded.exp !== 'number') {
      return { valid: false };
    }
    if (Date.now() > decoded.exp) return { valid: false };
    return { valid: true, jti: decoded.jti, email: decoded.email || 'admin', exp: decoded.exp };
  } catch {
    return { valid: false };
  }
}

export function generateRandomSecretHex(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export function detectImageType(bytes: Uint8Array): { ext: string; mime: string } | null {
  if (bytes.length < 12) return null;
  if (
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return { ext: '.png', mime: 'image/png' };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return { ext: '.webp', mime: 'image/webp' };
  }
  return null;
}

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

export {
  buildSafeAabDownloadFilename,
  isValidAabLocalFilename,
  isValidAabObjectKey,
  isValidAndroidPackageId,
  isValidUuid,
  isValidVersionName,
  parseVersionCode,
  sanitizeOriginalAabFilename,
} from '../server/aabValidation.ts';

export function isValidUploadImageFilename(name: string | undefined): boolean {
  if (!name) return false;
  return /^[a-f0-9-]+\.(png|jpg|webp)$/i.test(name.trim());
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

export function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function cleanStringArray(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function sanitizeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function decodeHeaderText(raw: string | null, maxLen: number): string {
  if (!raw) return '';
  try {
    return decodeURIComponent(raw).trim().slice(0, maxLen);
  } catch {
    return raw.trim().slice(0, maxLen);
  }
}

export function getClientIp(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    'unknown'
  );
}

export function toHex(buffer: ArrayBuffer): string {
  return bytesToHex(new Uint8Array(buffer));
}
