/**
 * Runtime-agnostic Android App Bundle (.aab) validation and safe filename helpers.
 * Shared by both the local Express dev server (server.ts) and the Cloudflare Worker (worker/*).
 */

const ASCII_DECODER = new TextDecoder('latin1');

export interface AabInspection {
  validZipEocd: boolean;
  hasBundleConfig: boolean;
  hasBaseManifest: boolean;
  hasV1Signature: boolean;
}

export function isZipHeader(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

/**
 * Inspects the tail window (ZIP End of Central Directory + Central Directory) of an .aab
 * to confirm BundleConfig.pb, base/manifest/AndroidManifest.xml, and JAR v1 signature entries.
 * Plain APKs, arbitrary ZIPs, and renamed non-bundle binaries are rejected.
 */
export function inspectAabTail(tail: Uint8Array): AabInspection {
  const len = tail.length;
  let eocdOffset = -1;
  const searchStart = Math.max(0, len - 65557);
  for (let i = len - 22; i >= searchStart; i -= 1) {
    if (
      tail[i] === 0x50 &&
      tail[i + 1] === 0x4b &&
      tail[i + 2] === 0x05 &&
      tail[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    return {
      validZipEocd: false,
      hasBundleConfig: false,
      hasBaseManifest: false,
      hasV1Signature: false,
    };
  }

  const text = ASCII_DECODER.decode(tail);
  const hasBundleConfig = text.includes('BundleConfig.pb');
  const hasBaseManifest = text.includes('base/manifest/AndroidManifest.xml');
  const hasV1Signature = /META-INF\/[^/\x00]{1,128}\.(RSA|DSA|EC|SF)/i.test(text);

  return {
    validZipEocd: true,
    hasBundleConfig,
    hasBaseManifest,
    hasV1Signature,
  };
}

export function validateAabInspection(
  inspection: AabInspection
): { ok: true } | { ok: false; error: string } {
  if (!inspection.validZipEocd) {
    return {
      ok: false,
      error: 'Invalid Android App Bundle archive. Missing valid ZIP End of Central Directory record.',
    };
  }
  if (!inspection.hasBundleConfig || !inspection.hasBaseManifest) {
    return {
      ok: false,
      error:
        'AAB structure verification failed. A valid Android App Bundle must contain BundleConfig.pb and base/manifest/AndroidManifest.xml.',
    };
  }
  if (!inspection.hasV1Signature) {
    return {
      ok: false,
      error:
        'Unsigned AAB rejected. Please upload a keystore-signed Android App Bundle containing META-INF signature entries (.SF/.RSA/.DSA/.EC).',
    };
  }
  return { ok: true };
}

export function isValidAabObjectKey(key: string | undefined): boolean {
  if (!key) return false;
  return /^aab-vault\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.aab$/i.test(
    key.trim()
  );
}

export function isValidAabLocalFilename(name: string | undefined): boolean {
  if (!name) return false;
  return /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.aab$/i.test(
    name.trim()
  );
}

export function isValidUuid(id: string | undefined): boolean {
  if (!id) return false;
  return /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id.trim());
}

export function isValidAndroidPackageId(pkg: string | undefined): boolean {
  if (!pkg) return false;
  const trimmed = pkg.trim();
  if (trimmed.length < 3 || trimmed.length > 150) return false;
  return /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(trimmed);
}

export function isValidVersionName(versionName: string | undefined): boolean {
  if (!versionName) return false;
  return /^[a-zA-Z0-9][a-zA-Z0-9._+-]{0,39}$/.test(versionName.trim());
}

export function parseVersionCode(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 && raw <= 2_147_483_647) {
    return raw;
  }
  if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) {
    const parsed = Number.parseInt(raw.trim(), 10);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 2_147_483_647) {
      return parsed;
    }
  }
  return null;
}

export function sanitizeOriginalAabFilename(raw: string): string {
  const base = raw.split(/[/\\]/).pop() || 'app-release.aab';
  const cleaned = base
    .replace(/\.\.+/g, '.')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^[_.-]+/, '')
    .slice(0, 120);
  if (!cleaned) return 'app-release.aab';
  if (/\.aab$/i.test(cleaned)) return cleaned;
  return `${cleaned}.aab`.slice(0, 120);
}

export function buildSafeAabDownloadFilename(
  packageId: string,
  versionName: string,
  versionCode: number
): string {
  const pkg = packageId.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'app-bundle';
  const ver = versionName.replace(/[^a-zA-Z0-9._+-]/g, '').slice(0, 24) || '0';
  return `${pkg}-v${ver}-code${versionCode}.aab`;
}
