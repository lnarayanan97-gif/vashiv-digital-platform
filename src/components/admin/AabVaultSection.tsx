import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Archive,
  Check,
  Copy,
  Download,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AabBackupRecord, AppRecord } from '../../types.ts';

interface VaultSummary {
  totalBackups: number;
  totalBytes: number;
  formattedTotalSize: string;
  maxSingleUploadBytes: number;
  maxMultipartUploadBytes: number;
  partSizeBytes: number;
  storageBackend: string;
}

interface AabVaultSectionProps {
  token: string;
  apps: AppRecord[];
  onNotice: (kind: 'ok' | 'err', text: string) => void;
  onChanged?: () => Promise<void>;
}

const SINGLE_UPLOAD_THRESHOLD_BYTES = 90 * 1024 * 1024; // Switch to 5 MB chunked multipart above 90 MB

const INITIAL_FAMILY_LEDGER = {
  appName: 'FAMILY LEDGER',
  packageId: 'com.vashivdigital.familyledger',
  versionName: '1.0',
  versionCode: '3',
  notes: 'Initial signed Google Play release bundle backup (app-release.aab).',
};

export const AabVaultSection: React.FC<AabVaultSectionProps> = ({
  token,
  apps,
  onNotice,
  onChanged,
}) => {
  const [backups, setBackups] = useState<AabBackupRecord[]>([]);
  const [summary, setSummary] = useState<VaultSummary | null>(null);
  const [loading, setLoading] = useState(true);

  // Upload form state (pre-initialized for FAMILY LEDGER v1.0 code 3 — no file fabricated)
  const familyLedgerApp = apps.find((a) => a.slug === 'family-ledger' || a.id === 'app-family-ledger');
  const [linkedAppId, setLinkedAppId] = useState<string>(familyLedgerApp?.id || '');
  const [appName, setAppName] = useState<string>(INITIAL_FAMILY_LEDGER.appName);
  const [packageId, setPackageId] = useState<string>(INITIAL_FAMILY_LEDGER.packageId);
  const [versionName, setVersionName] = useState<string>(INITIAL_FAMILY_LEDGER.versionName);
  const [versionCode, setVersionCode] = useState<string>(INITIAL_FAMILY_LEDGER.versionCode);
  const [notes, setNotes] = useState<string>('');
  const [aabFile, setAabFile] = useState<File | null>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStage, setUploadStage] = useState('');
  const activeUploadIdRef = useRef<string | null>(null);
  const activeXhrRef = useRef<XMLHttpRequest | null>(null);
  const cancelRequestedRef = useRef(false);

  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadVault = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/aab-vault', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as {
        backups?: AabBackupRecord[];
        summary?: VaultSummary;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load AAB Backup Vault.');
      }
      setBackups(data.backups || []);
      setSummary(data.summary || null);
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'Unable to load AAB Backup Vault.');
    } finally {
      setLoading(false);
    }
  }, [token, onNotice]);

  useEffect(() => {
    void loadVault();
  }, [loadVault]);

  useEffect(() => {
    if (!linkedAppId && familyLedgerApp) {
      setLinkedAppId(familyLedgerApp.id);
    }
  }, [familyLedgerApp, linkedAppId]);

  const applyFamilyLedgerPreset = () => {
    if (familyLedgerApp) setLinkedAppId(familyLedgerApp.id);
    setAppName(INITIAL_FAMILY_LEDGER.appName);
    setPackageId(INITIAL_FAMILY_LEDGER.packageId);
    setVersionName(INITIAL_FAMILY_LEDGER.versionName);
    setVersionCode(INITIAL_FAMILY_LEDGER.versionCode);
    setNotes(INITIAL_FAMILY_LEDGER.notes);
    onNotice('ok', 'Pre-filled FAMILY LEDGER (com.vashivdigital.familyledger · v1.0 · code 3). Select app-release.aab to upload.');
  };

  const handleSelectLinkedApp = (id: string) => {
    setLinkedAppId(id);
    const match = apps.find((a) => a.id === id);
    if (!match) return;
    setAppName(match.name);
    if (match.packageId) setPackageId(match.packageId);
    else if (match.slug === 'family-ledger') setPackageId('com.vashivdigital.familyledger');
  };

  const copyText = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const cancelUpload = async () => {
    cancelRequestedRef.current = true;
    activeXhrRef.current?.abort();
    const uploadId = activeUploadIdRef.current;
    if (uploadId) {
      activeUploadIdRef.current = null;
      await fetch(`/api/admin/aab-vault/multipart/${encodeURIComponent(uploadId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    setUploading(false);
    setUploadProgress(0);
    setUploadStage('');
    onNotice('ok', 'AAB upload cancelled.');
  };

  const uploadDirectStream = (file: File): Promise<AabBackupRecord> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      activeXhrRef.current = xhr;
      xhr.open('POST', '/api/admin/aab-vault');
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      xhr.setRequestHeader('X-Aab-Filename', encodeURIComponent(file.name));
      xhr.setRequestHeader('X-Aab-App-Name', encodeURIComponent(appName.trim()));
      xhr.setRequestHeader('X-Aab-Package-Id', encodeURIComponent(packageId.trim()));
      xhr.setRequestHeader('X-Aab-Version-Name', encodeURIComponent(versionName.trim()));
      xhr.setRequestHeader('X-Aab-Version-Code', versionCode.trim());
      if (linkedAppId) xhr.setRequestHeader('X-Aab-App-Id', linkedAppId);
      if (notes.trim()) xhr.setRequestHeader('X-Aab-Notes', encodeURIComponent(notes.trim()));

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && evt.total > 0) {
          const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
          setUploadProgress(pct);
          setUploadStage(pct < 100 ? `Uploading securely (${pct}%)...` : 'Verifying AAB structure & SHA-256...');
        }
      };
      xhr.onload = () => {
        activeXhrRef.current = null;
        try {
          const parsed = JSON.parse(xhr.responseText) as { backup?: AabBackupRecord; error?: string };
          if (xhr.status >= 200 && xhr.status < 300 && parsed.backup) {
            resolve(parsed.backup);
          } else {
            reject(new Error(parsed.error || `Upload failed (HTTP ${xhr.status}).`));
          }
        } catch {
          reject(new Error(`Upload failed (HTTP ${xhr.status}).`));
        }
      };
      xhr.onerror = () => {
        activeXhrRef.current = null;
        reject(new Error('Network error while uploading AAB backup.'));
      };
      xhr.onabort = () => {
        activeXhrRef.current = null;
        reject(new Error('Upload cancelled.'));
      };
      setUploadStage('Uploading securely...');
      xhr.send(file);
    });

  const uploadChunkedMultipart = async (file: File): Promise<AabBackupRecord> => {
    setUploadStage('Starting private multipart upload...');
    const startRes = await fetch('/api/admin/aab-vault/multipart/start', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        originalFilename: file.name,
        appName: appName.trim(),
        packageId: packageId.trim(),
        versionName: versionName.trim(),
        versionCode: Number.parseInt(versionCode.trim(), 10),
        appId: linkedAppId || undefined,
        notes: notes.trim(),
        totalBytes: file.size,
      }),
    });
    const startData = (await startRes.json()) as {
      uploadId?: string;
      partSizeBytes?: number;
      error?: string;
    };
    if (!startRes.ok || !startData.uploadId) {
      throw new Error(startData.error || 'Could not initialize multipart AAB upload.');
    }

    const uploadId = startData.uploadId;
    activeUploadIdRef.current = uploadId;
    const partSize = Math.max(startData.partSizeBytes || 5 * 1024 * 1024, 5 * 1024 * 1024);
    const totalParts = Math.ceil(file.size / partSize);

    try {
      for (let i = 0; i < totalParts; i += 1) {
        if (cancelRequestedRef.current) throw new Error('Upload cancelled.');
        const partNumber = i + 1;
        const start = i * partSize;
        const end = Math.min(file.size, start + partSize);
        const chunk = file.slice(start, end);
        setUploadStage(`Uploading chunk ${partNumber} of ${totalParts}...`);

        const partRes = await fetch(
          `/api/admin/aab-vault/multipart/${encodeURIComponent(uploadId)}/part/${partNumber}`,
          {
            method: 'PUT',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/octet-stream',
            },
            body: chunk,
          }
        );
        if (!partRes.ok) {
          const errData = (await partRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error || `Chunk ${partNumber} upload failed.`);
        }
        setUploadProgress(Math.min(95, Math.round((end / file.size) * 95)));
      }

      if (cancelRequestedRef.current) throw new Error('Upload cancelled.');
      setUploadStage('Assembling bundle & verifying SHA-256 signature...');
      const completeRes = await fetch(
        `/api/admin/aab-vault/multipart/${encodeURIComponent(uploadId)}/complete`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const completeData = (await completeRes.json()) as { backup?: AabBackupRecord; error?: string };
      if (!completeRes.ok || !completeData.backup) {
        throw new Error(completeData.error || 'AAB verification failed after upload.');
      }
      activeUploadIdRef.current = null;
      return completeData.backup;
    } catch (err) {
      if (activeUploadIdRef.current === uploadId) {
        activeUploadIdRef.current = null;
        await fetch(`/api/admin/aab-vault/multipart/${encodeURIComponent(uploadId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
      throw err;
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aabFile) {
      onNotice('err', 'Please select a signed .aab file (such as app-release.aab).');
      return;
    }
    if (!/\.aab$/i.test(aabFile.name)) {
      onNotice('err', 'Only Android App Bundle (.aab) files are accepted in this vault.');
      return;
    }
    if (!/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(packageId.trim())) {
      onNotice('err', 'Enter a valid Android application ID (e.g. com.vashivdigital.familyledger).');
      return;
    }
    if (!/^\d+$/.test(versionCode.trim()) || Number.parseInt(versionCode.trim(), 10) < 1) {
      onNotice('err', 'Version code must be a positive integer.');
      return;
    }

    cancelRequestedRef.current = false;
    setUploading(true);
    setUploadProgress(0);
    setUploadStage('Preparing secure upload...');

    try {
      const backup =
        aabFile.size > SINGLE_UPLOAD_THRESHOLD_BYTES
          ? await uploadChunkedMultipart(aabFile)
          : await uploadDirectStream(aabFile);

      setUploadProgress(100);
      setAabFile(null);
      setNotes('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadVault();
      if (onChanged) await onChanged();
      onNotice(
        'ok',
        `Backed up ${backup.appName} v${backup.versionName} (code ${backup.versionCode}) — ${backup.formattedSize}. SHA-256: ${backup.sha256.slice(0, 16)}…`
      );
    } catch (err) {
      if (!cancelRequestedRef.current) {
        onNotice('err', err instanceof Error ? err.message : 'AAB backup upload failed.');
      }
    } finally {
      setUploading(false);
      setUploadProgress(0);
      setUploadStage('');
    }
  };

  const handleDownload = async (backup: AabBackupRecord) => {
    setDownloadingId(backup.id);
    try {
      const res = await fetch(`/api/admin/aab-vault/${encodeURIComponent(backup.id)}/download`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Private download failed.');
      }
      const headerSha = res.headers.get('X-Aab-Sha256') || '';
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${backup.packageId}-v${backup.versionName}-code${backup.versionCode}.aab`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotice(
        'ok',
        `Downloaded ${backup.originalFilename} (${backup.formattedSize}).${headerSha ? ` Verified SHA-256: ${headerSha.slice(0, 16)}…` : ''}`
      );
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (backup: AabBackupRecord) => {
    setDeletingId(backup.id);
    try {
      const res = await fetch(`/api/admin/aab-vault/${encodeURIComponent(backup.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Delete failed.');
      }
      setConfirmDeleteId(null);
      await loadVault();
      if (onChanged) await onChanged();
      onNotice('ok', `Deleted AAB backup ${backup.appName} v${backup.versionName} (code ${backup.versionCode}).`);
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'Failed to delete backup.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Private Vault Security Summary */}
      <div className="rounded-2xl border border-emerald-500/20 bg-[#0D1B2A] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-emerald-500/15 p-2.5 text-emerald-300 shrink-0">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Private Android App Bundle (.aab) Backup Vault
              </h2>
              <p className="mt-1 text-xs text-[#A7B3C5] leading-relaxed">
                Admin-only encrypted-transport archive for keystore-signed Google Play App Bundles. No public R2 URLs are ever exposed—uploads, listings, downloads, and deletions require a verified Super Admin session and never appear on public pages or <span className="font-mono text-white">/downloads</span>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={applyFamilyLedgerPreset}
            className="shrink-0 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
          >
            Prefill FAMILY LEDGER v1.0 (3)
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 pt-4 border-t border-white/[0.06]">
          <div>
            <p className="text-[11px] text-[#A7B3C5]">Stored Bundles</p>
            <p className="mt-0.5 font-display text-xl font-bold text-white tabular-nums">
              {summary?.totalBackups ?? backups.length}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#A7B3C5]">Total Vault Size</p>
            <p className="mt-0.5 font-display text-xl font-bold text-white tabular-nums">
              {summary?.formattedTotalSize ?? '0 B'}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#A7B3C5]">Max File Size</p>
            <p className="mt-0.5 font-display text-xl font-bold text-white tabular-nums">
              {summary ? `${Math.round(summary.maxMultipartUploadBytes / (1024 * 1024))} MB` : '250 MB'}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#A7B3C5]">Storage Target</p>
            <p className="mt-1 font-mono text-[11px] text-emerald-300 truncate">
              {summary?.storageBackend || 'private-r2 (aab-vault/)'}
            </p>
          </div>
        </div>
      </div>

      {/* Upload Form */}
      <form
        onSubmit={(e) => void handleUploadSubmit(e)}
        className="rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-6 space-y-5"
      >
        <div>
          <h3 className="font-display text-lg font-bold text-white">Upload Signed AAB Backup</h3>
          <p className="mt-1 text-xs text-[#A7B3C5]">
            Validates <span className="font-mono text-white">.aab</span> extension, ZIP structure, <span className="font-mono text-white">BundleConfig.pb</span>, <span className="font-mono text-white">base/manifest/AndroidManifest.xml</span>, and keystore JAR signature before committing SHA-256 metadata. Files over 90 MB automatically use 5 MB chunked multipart uploads.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="aab-linked-app" className="block text-xs text-[#A7B3C5] mb-1">
              Link to Catalog App (optional)
            </label>
            <select
              id="aab-linked-app"
              value={linkedAppId}
              onChange={(e) => handleSelectLinkedApp(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white"
            >
              <option value="" className="bg-[#071426]">
                Standalone backup (unlinked)
              </option>
              {apps.map((app) => (
                <option key={app.id} value={app.id} className="bg-[#071426]">
                  {app.name} ({app.slug})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="aab-app-name" className="block text-xs text-[#A7B3C5] mb-1">
              Application Name *
            </label>
            <input
              id="aab-app-name"
              required
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              placeholder="FAMILY LEDGER"
              className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label htmlFor="aab-package-id" className="block text-xs text-[#A7B3C5] mb-1">
              Application ID (Package Name) *
            </label>
            <input
              id="aab-package-id"
              required
              value={packageId}
              onChange={(e) => setPackageId(e.target.value)}
              placeholder="com.vashivdigital.familyledger"
              className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm font-mono text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="aab-version-name" className="block text-xs text-[#A7B3C5] mb-1">
                Version Name *
              </label>
              <input
                id="aab-version-name"
                required
                value={versionName}
                onChange={(e) => setVersionName(e.target.value)}
                placeholder="1.0"
                className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm font-mono text-white"
              />
            </div>
            <div>
              <label htmlFor="aab-version-code" className="block text-xs text-[#A7B3C5] mb-1">
                Version Code *
              </label>
              <input
                id="aab-version-code"
                required
                type="number"
                min={1}
                step={1}
                value={versionCode}
                onChange={(e) => setVersionCode(e.target.value)}
                placeholder="3"
                className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm font-mono text-white"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="aab-file" className="block text-xs text-[#A7B3C5] mb-1">
              Signed Android App Bundle File (.aab — max 250 MB) *
            </label>
            <input
              ref={fileInputRef}
              id="aab-file"
              type="file"
              required
              accept=".aab,application/octet-stream"
              onChange={(e) => setAabFile(e.target.files?.[0] || null)}
              className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-xs text-white file:mr-3 file:rounded-md file:border-0 file:bg-emerald-500 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#05121F]"
            />
            {aabFile && (
              <p className="mt-1.5 text-[11px] font-mono text-emerald-300">
                Selected: {aabFile.name} ({(aabFile.size / (1024 * 1024)).toFixed(2)} MB)
                {aabFile.size > SINGLE_UPLOAD_THRESHOLD_BYTES ? ' · Will upload in 5 MB chunks' : ' · Direct encrypted stream'}
              </p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="aab-notes" className="block text-xs text-[#A7B3C5] mb-1">
              Backup Notes / Build Reference (optional)
            </label>
            <textarea
              id="aab-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Google Play internal/production signed bundle, keystore alias reference (never enter passwords or private keys)..."
              className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        {uploading && (
          <div className="space-y-2 rounded-xl border border-emerald-500/25 bg-[#071426] p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-emerald-200">{uploadStage}</span>
              <span className="font-mono text-white tabular-nums">{uploadProgress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-emerald-500 transition-all duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={uploading || !aabFile}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-2.5 text-sm font-semibold text-[#05121F] hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            {uploading ? 'Verifying & Storing AAB...' : 'Verify & Archive AAB Backup'}
          </button>
          {uploading && (
            <button
              type="button"
              onClick={() => void cancelUpload()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/30 px-4 py-2.5 text-xs font-medium text-red-200 hover:bg-red-500/10 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Cancel Upload
            </button>
          )}
        </div>
      </form>

      {/* Vault Inventory */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Archive className="h-5 w-5 text-emerald-300" />
            <h3 className="font-display text-lg font-bold text-white">
              Archived App Bundles ({backups.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={() => void loadVault()}
            className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/[0.07] cursor-pointer"
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-[#A7B3C5]">Loading private vault inventory...</p>
        ) : backups.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-white/15 bg-[#071426] px-6 py-8 text-center">
            <p className="text-sm font-medium text-white">No AAB backups archived yet</p>
            <p className="mt-1.5 text-xs text-[#A7B3C5]">
              Ready for <span className="font-mono text-emerald-300">FAMILY LEDGER</span> (<span className="font-mono text-white">com.vashivdigital.familyledger</span>, v1.0, code 3). Upload your signed <span className="font-mono text-white">app-release.aab</span> above to store it privately with a verified SHA-256 checksum.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-white/[0.07]">
            {backups.map((b) => (
              <div key={b.id} className="py-5 space-y-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-bold text-white">{b.appName}</span>
                      <span className="font-mono text-xs text-emerald-300">
                        v{b.versionName} (code {b.versionCode})
                      </span>
                      {b.bundleVerified && b.signedVerified && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-emerald-200">
                          <ShieldCheck className="h-3 w-3" />
                          Verified Signed AAB
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-[#A7B3C5]">{b.packageId}</p>
                    <p className="text-xs text-[#A7B3C5]">
                      Original: <span className="font-mono text-white">{b.originalFilename}</span>
                      {' · '}
                      {b.formattedSize} ({b.byteSize.toLocaleString()} bytes)
                    </p>
                    <p className="text-xs text-[#A7B3C5]">
                      Uploaded by <span className="text-white">{b.uploadedBy}</span> on{' '}
                      {new Date(b.uploadedAt).toLocaleString()}
                    </p>
                    <p className="font-mono text-[10.5px] text-[#A7B3C5] break-all">
                      Private key: <span className="text-white">{b.r2ObjectKey}</span>
                    </p>
                    <p className="font-mono text-[10.5px] text-[#A7B3C5] break-all">
                      SHA-256: <span className="text-emerald-200">{b.sha256}</span>
                    </p>
                    {b.notes && (
                      <p className="pt-1 text-xs text-[#A7B3C5] whitespace-pre-line">{b.notes}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void copyText(b.sha256, `sha-${b.id}`)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-white hover:bg-white/[0.07] cursor-pointer"
                    >
                      {copiedKey === `sha-${b.id}` ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedKey === `sha-${b.id}` ? 'Copied' : 'Copy SHA'}
                    </button>

                    <button
                      type="button"
                      disabled={downloadingId === b.id}
                      onClick={() => void handleDownload(b)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-[#05121F] hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {downloadingId === b.id ? 'Downloading...' : 'Download'}
                    </button>

                    {confirmDeleteId === b.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === b.id}
                          onClick={() => void handleDelete(b)}
                          className="rounded-lg bg-red-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-400 disabled:opacity-60 cursor-pointer"
                        >
                          {deletingId === b.id ? 'Deleting...' : 'Confirm Delete'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-white/15 px-2 py-1.5 text-xs text-[#A7B3C5] hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(b.id)}
                        className="rounded-lg border border-red-400/25 p-1.5 text-red-300 hover:bg-red-500/10 cursor-pointer"
                        aria-label={`Delete ${b.appName} v${b.versionName} AAB backup`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Honest Provisioning Checklist Note */}
      <div className="rounded-xl border border-white/[0.08] bg-[#071426] p-4 text-xs text-[#A7B3C5] space-y-1.5">
        <p className="font-semibold text-white">Cloudflare Production Readiness Note</p>
        <p>
          In production, AAB files are stored inside the existing private <span className="font-mono text-white">R2_APKS</span> bucket under the <span className="font-mono text-white">aab-vault/</span> prefix (no separate public bucket URL). Before deploying to Cloudflare Workers, replace the placeholder D1 <span className="font-mono text-white">database_id</span> in <span className="font-mono text-white">wrangler.jsonc</span> and apply <span className="font-mono text-white">migrations/0002_aab_vault.sql</span> alongside <span className="font-mono text-white">0001_init.sql</span>.
        </p>
      </div>
    </div>
  );
};
