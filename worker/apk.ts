import { MAX_APK_BYTES, R2_MULTIPART_THRESHOLD_BYTES, R2_PART_SIZE_BYTES } from './types.ts';

/**
 * Pure TypeScript incremental SHA-256 hasher so streaming APK uploads
 * compute exact checksums with constant O(1) memory on Cloudflare Workers.
 */
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export class Sha256Hasher {
  private h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  private buffer = new Uint8Array(64);
  private bufferLen = 0;
  private totalBytes = 0;
  private w = new Uint32Array(64);

  update(chunk: Uint8Array): void {
    this.totalBytes += chunk.length;
    let offset = 0;
    while (offset < chunk.length) {
      const copy = Math.min(64 - this.bufferLen, chunk.length - offset);
      this.buffer.set(chunk.subarray(offset, offset + copy), this.bufferLen);
      this.bufferLen += copy;
      offset += copy;
      if (this.bufferLen === 64) {
        this.processBlock(this.buffer);
        this.bufferLen = 0;
      }
    }
  }

  digestHex(): string {
    const bitLen = BigInt(this.totalBytes) * 8n;
    const pad = new Uint8Array(this.bufferLen < 56 ? 64 - this.bufferLen : 128 - this.bufferLen);
    pad[0] = 0x80;
    const view = new DataView(pad.buffer);
    view.setBigUint64(pad.length - 8, bitLen, false);
    this.update(pad);

    let hex = '';
    for (let i = 0; i < 8; i += 1) {
      hex += this.h[i].toString(16).padStart(8, '0');
    }
    return hex;
  }

  private processBlock(block: Uint8Array): void {
    const view = new DataView(block.buffer, block.byteOffset, 64);
    const w = this.w;
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = this.h;
    for (let i = 0; i < 64; i += 1) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    this.h[0] = (this.h[0] + a) >>> 0;
    this.h[1] = (this.h[1] + b) >>> 0;
    this.h[2] = (this.h[2] + c) >>> 0;
    this.h[3] = (this.h[3] + d) >>> 0;
    this.h[4] = (this.h[4] + e) >>> 0;
    this.h[5] = (this.h[5] + f) >>> 0;
    this.h[6] = (this.h[6] + g) >>> 0;
    this.h[7] = (this.h[7] + h) >>> 0;
  }
}

export function isZipHeader(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

const ASCII_DECODER = new TextDecoder('latin1');
const APK_SIG_MAGIC = 'APK Sig Block 42';

/**
 * Inspects the tail window (ZIP End of Central Directory + Central Directory) of an APK
 * to confirm AndroidManifest.xml exists and detect v1 (JAR) or v2/v3 APK signing blocks.
 */
export function inspectApkTail(tail: Uint8Array): {
  validZipEocd: boolean;
  hasAndroidManifest: boolean;
  hasSignatureBlock: boolean;
  hasV1Signature: boolean;
} {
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
      hasAndroidManifest: false,
      hasSignatureBlock: false,
      hasV1Signature: false,
    };
  }

  const text = ASCII_DECODER.decode(tail);
  const hasAndroidManifest = text.includes('AndroidManifest.xml');
  const hasSignatureBlock = text.includes(APK_SIG_MAGIC);
  const hasV1Signature =
    /META-INF\/[^/\x00]{1,128}\.(RSA|DSA|EC|SF)/i.test(text) ||
    text.includes('META-INF/MANIFEST.MF');

  return {
    validZipEocd: true,
    hasAndroidManifest,
    hasSignatureBlock,
    hasV1Signature,
  };
}

function appendTailWindow(current: Uint8Array, chunk: Uint8Array, maxWindowBytes: number): Uint8Array {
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

export interface ApkUploadResult {
  ok: true;
  byteSize: number;
  sha256: string;
  verificationMode: 'v2/v3-block' | 'v1-jar';
}

export interface ApkUploadError {
  ok: false;
  status: number;
  error: string;
}

/**
 * Streams an incoming APK request body to Cloudflare R2 using multipart upload for files > 5 MB,
 * computing SHA-256 incrementally and verifying ZIP header, AndroidManifest.xml, and APK signature markers.
 * Any rejected file is cleanly aborted/deleted from R2.
 */
export async function streamAndVerifyApkToR2(
  bucket: R2Bucket,
  key: string,
  body: ReadableStream<Uint8Array> | null,
  originalFilename: string
): Promise<ApkUploadResult | ApkUploadError> {
  if (!body) {
    return { ok: false, status: 400, error: 'Empty APK upload payload.' };
  }

  const reader = body.getReader();
  const hasher = new Sha256Hasher();
  let totalBytes = 0;
  let firstBytes: Uint8Array<ArrayBufferLike> = new Uint8Array(0);
  // Keep up to 2 MB tail in memory to inspect ZIP Central Directory & APK Sig Block 42.
  let tailWindow: Uint8Array<ArrayBufferLike> = new Uint8Array(0);
  const TAIL_WINDOW_MAX = 2 * 1024 * 1024;

  // Buffer up to 5 MB parts for R2 multipart upload (single put if total <= 5 MB).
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

  const flushPart = async (force: boolean) => {
    if (partSize === 0) return;
    if (!force && partSize < R2_PART_SIZE_BYTES) return;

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
          contentType: 'application/vnd.android.package-archive',
        },
        customMetadata: {
          originalName: originalFilename,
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
      if (totalBytes > MAX_APK_BYTES) {
        await reader.cancel().catch(() => {});
        await abortUpload();
        return {
          ok: false,
          status: 413,
          error: `APK file exceeds the ${Math.round(MAX_APK_BYTES / (1024 * 1024))} MB upload limit.`,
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

      if (partSize >= R2_MULTIPART_THRESHOLD_BYTES) {
        await flushPart(true);
      }
    }

    if (totalBytes < 64 || !isZipHeader(firstBytes)) {
      await abortUpload();
      return {
        ok: false,
        status: 400,
        error: 'Invalid APK archive. The file must be a valid Android ZIP/APK package.',
      };
    }

    const inspection = inspectApkTail(tailWindow);
    if (!inspection.validZipEocd || !inspection.hasAndroidManifest) {
      await abortUpload();
      return {
        ok: false,
        status: 400,
        error:
          'APK structure verification failed. The uploaded package does not contain a valid ZIP directory with AndroidManifest.xml.',
      };
    }

    if (!inspection.hasSignatureBlock && !inspection.hasV1Signature) {
      await abortUpload();
      return {
        ok: false,
        status: 400,
        error:
          'Unsigned APK rejected. Please upload a keystore-signed Android APK (v1 JAR or v2/v3 APK Signature Scheme).',
      };
    }

    const sha256 = hasher.digestHex();
    const verificationMode = inspection.hasSignatureBlock ? 'v2/v3-block' : 'v1-jar';

    if (uploadState.multipart) {
      if (partSize > 0) await flushPart(true);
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
          contentType: 'application/vnd.android.package-archive',
        },
        customMetadata: {
          originalName: originalFilename,
          sha256,
          verificationMode,
        },
      });
    }

    return { ok: true, byteSize: totalBytes, sha256, verificationMode };
  } catch (err) {
    await abortUpload();
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? `APK storage failed: ${err.message}` : 'APK storage failed.',
    };
  }
}
