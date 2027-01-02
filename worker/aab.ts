import {
  type AabInspection,
  inspectAabTail,
  isZipHeader,
  validateAabInspection,
} from '../server/aabValidation.ts';
import { Sha256Hasher } from './apk.ts';
import {
  MAX_AAB_BYTES,
  MAX_SINGLE_AAB_BYTES,
  R2_MULTIPART_THRESHOLD_BYTES,
  R2_PART_SIZE_BYTES,
} from './types.ts';

export { type AabInspection, inspectAabTail, validateAabInspection };

const TAIL_WINDOW_MAX = 2 * 1024 * 1024;

function appendTailWindow(
  current: Uint8Array<ArrayBufferLike>,
  chunk: Uint8Array<ArrayBufferLike>,
  maxWindowBytes: number
): Uint8Array<ArrayBufferLike> {
  if (chunk.length >= maxWindowBytes) {
    return chunk.slice(chunk.length - maxWindowBytes);
  }
  const combinedLen = current.length + chunk.length;
  if (combinedLen <= maxWindowBytes) {
    const out = new Uint8Array(combinedLen);
    out.set(current, 0);
    out.set(chunk, current.length);
    return out;
  }
  const keepFromCurrent = maxWindowBytes - chunk.length;
  const out = new Uint8Array(maxWindowBytes);
  out.set(current.subarray(current.length - keepFromCurrent), 0);
  out.set(chunk, keepFromCurrent);
  return out;
}

export interface AabUploadResult {
  ok: true;
  byteSize: number;
  sha256: string;
  signedVerified: boolean;
  bundleVerified: boolean;
}

export interface AabUploadError {
  ok: false;
  status: number;
  error: string;
}

/**
 * Streams an incoming .aab binary upload straight into private Cloudflare R2 storage using
 * 5 MB multipart uploads (>5 MB), computing SHA-256 incrementally and verifying BundleConfig.pb,
 * base/manifest/AndroidManifest.xml, and JAR signature markers in constant memory.
 */
export async function streamAndVerifyAabToR2(
  bucket: R2Bucket,
  key: string,
  body: ReadableStream<Uint8Array> | null,
  originalFilename: string,
  metadata: {
    packageId: string;
    versionName: string;
    versionCode: number;
    uploadedBy: string;
  }
): Promise<AabUploadResult | AabUploadError> {
  if (!body) {
    return { ok: false, status: 400, error: 'Empty AAB upload payload.' };
  }

  const reader = body.getReader();
  const hasher = new Sha256Hasher();
  let totalBytes = 0;
  let firstBytes: Uint8Array<ArrayBufferLike> = new Uint8Array(0);
  let tailWindow: Uint8Array<ArrayBufferLike> = new Uint8Array(0);

  let partChunks: Uint8Array[] = [];
  let partSize = 0;
  const uploadState: { multipart: R2MultipartUpload | null } = { multipart: null };
  const uploadedParts: R2UploadedPart[] = [];
  let nextPartNumber = 1;

  const abortUpload = async () => {
    if (uploadState.multipart) {
      await uploadState.multipart.abort().catch(() => {});
    }
  };

  const flushPart = async () => {
    if (partSize === 0) return;
    const merged = new Uint8Array(partSize);
    let offset = 0;
    for (const c of partChunks) {
      merged.set(c, offset);
      offset += c.length;
    }
    partChunks = [];
    partSize = 0;

    if (!uploadState.multipart) {
      uploadState.multipart = await bucket.createMultipartUpload(key, {
        httpMetadata: {
          contentType: 'application/octet-stream',
        },
        customMetadata: {
          kind: 'aab-backup',
          originalName: originalFilename,
          packageId: metadata.packageId,
          versionName: metadata.versionName,
          versionCode: String(metadata.versionCode),
          uploadedBy: metadata.uploadedBy,
        },
      });
    }
    const part = await uploadState.multipart.uploadPart(nextPartNumber, merged);
    uploadedParts.push(part);
    nextPartNumber += 1;
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (!value || value.length === 0) continue;

      totalBytes += value.length;
      if (totalBytes > MAX_SINGLE_AAB_BYTES) {
        await reader.cancel().catch(() => {});
        await abortUpload();
        return {
          ok: false,
          status: 413,
          error: `Single-request upload exceeds ${Math.round(MAX_SINGLE_AAB_BYTES / (1024 * 1024))} MB. Use the chunked multipart upload flow for larger AAB files (up to ${Math.round(MAX_AAB_BYTES / (1024 * 1024))} MB).`,
        };
      }

      if (firstBytes.length < 4) {
        const needed = 4 - firstBytes.length;
        const nextFirst = new Uint8Array(firstBytes.length + Math.min(needed, value.length));
        nextFirst.set(firstBytes, 0);
        nextFirst.set(value.subarray(0, needed), firstBytes.length);
        firstBytes = nextFirst;
      }

      hasher.update(value);
      tailWindow = appendTailWindow(tailWindow, value, TAIL_WINDOW_MAX);

      partChunks.push(value);
      partSize += value.length;

      if (partSize >= R2_MULTIPART_THRESHOLD_BYTES && partSize >= R2_PART_SIZE_BYTES) {
        await flushPart();
      }
    }

    if (totalBytes < 64 || !isZipHeader(firstBytes)) {
      await abortUpload();
      return {
        ok: false,
        status: 400,
        error: 'Invalid AAB file. The file must be a valid ZIP-based Android App Bundle archive.',
      };
    }

    const inspection = inspectAabTail(tailWindow);
    const check = validateAabInspection(inspection);
    if (!check.ok) {
      await abortUpload();
      return { ok: false, status: 400, error: check.error };
    }

    const sha256 = hasher.digestHex();

    if (uploadState.multipart) {
      if (partSize > 0) await flushPart();
      await uploadState.multipart.complete(uploadedParts);
    } else {
      const merged = new Uint8Array(partSize);
      let offset = 0;
      for (const c of partChunks) {
        merged.set(c, offset);
        offset += c.length;
      }
      await bucket.put(key, merged, {
        httpMetadata: {
          contentType: 'application/octet-stream',
        },
        customMetadata: {
          kind: 'aab-backup',
          originalName: originalFilename,
          packageId: metadata.packageId,
          versionName: metadata.versionName,
          versionCode: String(metadata.versionCode),
          sha256,
          uploadedBy: metadata.uploadedBy,
        },
      });
    }

    return {
      ok: true,
      byteSize: totalBytes,
      sha256,
      signedVerified: inspection.hasV1Signature,
      bundleVerified: inspection.hasBundleConfig && inspection.hasBaseManifest,
    };
  } catch (err) {
    await abortUpload();
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? `AAB storage failed: ${err.message}` : 'AAB storage failed.',
    };
  }
}

/**
 * Verifies a completed multipart AAB object directly in R2 using bounded range reads
 * for header/tail inspection plus a constant-memory streaming SHA-256 checksum.
 * Deletes the R2 object immediately if any check fails.
 */
export async function verifyCompletedAabInR2(
  bucket: R2Bucket,
  key: string
): Promise<AabUploadResult | AabUploadError> {
  const head = await bucket.head(key);
  if (!head) {
    return { ok: false, status: 404, error: 'Uploaded AAB object was not found in private storage.' };
  }
  if (head.size < 64 || head.size > MAX_AAB_BYTES) {
    await bucket.delete(key).catch(() => {});
    return {
      ok: false,
      status: head.size > MAX_AAB_BYTES ? 413 : 400,
      error:
        head.size > MAX_AAB_BYTES
          ? `AAB file exceeds the ${Math.round(MAX_AAB_BYTES / (1024 * 1024))} MB vault limit.`
          : 'Invalid AAB file size.',
    };
  }

  const headRange = await bucket.get(key, { range: { offset: 0, length: 4 } });
  const firstBytes = headRange ? new Uint8Array(await headRange.arrayBuffer()) : new Uint8Array(0);
  if (!isZipHeader(firstBytes)) {
    await bucket.delete(key).catch(() => {});
    return {
      ok: false,
      status: 400,
      error: 'Invalid AAB file. The file must be a valid ZIP-based Android App Bundle archive.',
    };
  }

  const suffixLen = Math.min(head.size, TAIL_WINDOW_MAX);
  const tailRange = await bucket.get(key, { range: { suffix: suffixLen } });
  const tailBytes = tailRange ? new Uint8Array(await tailRange.arrayBuffer()) : new Uint8Array(0);
  const inspection = inspectAabTail(tailBytes);
  const check = validateAabInspection(inspection);
  if (!check.ok) {
    await bucket.delete(key).catch(() => {});
    return { ok: false, status: 400, error: check.error };
  }

  const fullObj = await bucket.get(key);
  if (!fullObj?.body) {
    await bucket.delete(key).catch(() => {});
    return { ok: false, status: 500, error: 'Failed to stream AAB for SHA-256 verification.' };
  }

  const reader = fullObj.body.getReader();
  const hasher = new Sha256Hasher();
  let hashedBytes = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (!value || value.length === 0) continue;
      hashedBytes += value.length;
      hasher.update(value);
    }
  } catch (err) {
    await bucket.delete(key).catch(() => {});
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? `AAB verification failed: ${err.message}` : 'AAB verification failed.',
    };
  }

  return {
    ok: true,
    byteSize: hashedBytes || head.size,
    sha256: hasher.digestHex(),
    signedVerified: inspection.hasV1Signature,
    bundleVerified: inspection.hasBundleConfig && inspection.hasBaseManifest,
  };
}
