import React, { useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { AppIcon } from '../AppIcon.tsx';
import type { AppRecord, ReleaseStatus, StoredApkRecord } from '../../types.ts';

const STATUS_OPTIONS: ReleaseStatus[] = [
  'Coming Soon',
  'In Development',
  'Testing',
  'Available on Google Play',
  'Official APK Available',
];

function splitLines(value: string): string[] {
  return value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

function splitComma(value: string): string[] {
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

interface AdminAppFormProps {
  mode: 'create' | 'edit';
  initialApp?: AppRecord;
  token: string;
  onSaved: (app: AppRecord) => Promise<void>;
  onDeleted?: (app: AppRecord) => Promise<void>;
  onNotice: (kind: 'ok' | 'err', text: string) => void;
}

export const AdminAppForm: React.FC<AdminAppFormProps> = ({
  mode,
  initialApp,
  token,
  onSaved,
  onDeleted,
  onNotice,
}) => {
  const [name, setName] = useState(initialApp?.name || '');
  const [slug, setSlug] = useState(initialApp?.slug || '');
  const [category, setCategory] = useState(initialApp?.category || 'Android Application');
  const [tagline, setTagline] = useState(initialApp?.tagline || '');
  const [shortDescription, setShortDescription] = useState(initialApp?.shortDescription || '');
  const [fullDescription, setFullDescription] = useState(initialApp?.fullDescription || '');
  const [iconUrl, setIconUrl] = useState(initialApp?.iconUrl || '');
  const [screenshots, setScreenshots] = useState<string[]>(initialApp?.screenshots || []);
  const [featuresText, setFeaturesText] = useState((initialApp?.features || []).join('\n'));
  const [languagesText, setLanguagesText] = useState((initialApp?.languages || ['English']).join(', '));
  const [technologiesText, setTechnologiesText] = useState(
    (initialApp?.technologies || ['Kotlin', 'Jetpack Compose', 'Android']).join(', ')
  );
  const [backendArchitecture, setBackendArchitecture] = useState(
    initialApp?.backendArchitecture || 'Independent application architecture.'
  );
  const [releaseStatus, setReleaseStatus] = useState<ReleaseStatus>(
    initialApp?.releaseStatus || 'In Development'
  );
  const [version, setVersion] = useState(initialApp?.version || 'Not yet released');
  const [lastUpdated, setLastUpdated] = useState(
    initialApp?.lastUpdated || (mode === 'create' ? new Date().toISOString().slice(0, 10) : 'Not yet published')
  );
  const [minAndroid, setMinAndroid] = useState(initialApp?.minAndroid || 'Android 8.0+');
  const [apkSize, setApkSize] = useState(initialApp?.apkSize || 'Not yet packaged');
  const [apkUrl, setApkUrl] = useState(initialApp?.apkUrl || '');
  const [storedApkFilename, setStoredApkFilename] = useState<string | undefined>(
    initialApp?.storedApkFilename
  );
  const [sha256, setSha256] = useState(initialApp?.sha256 || '');
  const [playStoreUrl, setPlayStoreUrl] = useState(initialApp?.playStoreUrl || '');
  const [packageId, setPackageId] = useState(initialApp?.packageId || '');
  const [initialReleaseNotes, setInitialReleaseNotes] = useState('');
  const [published, setPublished] = useState(initialApp?.published ?? false);
  const [featured, setFeatured] = useState(initialApp?.featured ?? false);
  const [downloadAvailable, setDownloadAvailable] = useState(initialApp?.downloadAvailable ?? false);
  const [offlineCapable, setOfflineCapable] = useState(initialApp?.offlineCapable ?? false);

  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingApk, setUploadingApk] = useState(false);

  const uploadImageFile = async (file: File, target: 'icon' | 'screenshot') => {
    if (file.size > 4 * 1024 * 1024) {
      onNotice('err', 'Image file must be smaller than 4 MB.');
      return;
    }
    setUploadingImage(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await fetch('/api/admin/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ dataUrl: reader.result }),
        });
        const data = (await res.json()) as { url?: string; error?: string };
        if (!res.ok || !data.url) throw new Error(data.error || 'Image upload failed.');
        if (target === 'icon') {
          setIconUrl(data.url);
        } else {
          setScreenshots((prev) => [...prev, data.url!]);
        }
        onNotice('ok', `${target === 'icon' ? 'App icon' : 'Screenshot'} uploaded. Save to apply.`);
      } catch (err) {
        onNotice('err', err instanceof Error ? err.message : 'Image upload failed.');
      } finally {
        setUploadingImage(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const uploadSignedApk = async (file: File) => {
    if (!/\.apk$/i.test(file.name)) {
      onNotice('err', 'Please select a signed Android package (.apk) file.');
      return;
    }
    setUploadingApk(true);
    try {
      const res = await fetch('/api/admin/upload-apk', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/vnd.android.package-archive',
          'X-Apk-Filename': encodeURIComponent(file.name),
          'X-App-Id': mode === 'edit' && initialApp ? initialApp.id : '',
          'X-Apk-Version': encodeURIComponent(version),
          'X-Apk-Min-Android': encodeURIComponent(minAndroid),
          'X-Apk-Notes': encodeURIComponent(initialReleaseNotes || `Uploaded ${file.name}`),
          'X-Apk-Enable-Download': String(downloadAvailable),
        },
        body: file,
      });
      const data = (await res.json()) as {
        apk?: StoredApkRecord;
        app?: AppRecord | null;
        error?: string;
      };
      if (!res.ok || !data.apk) throw new Error(data.error || 'APK upload failed.');
      setStoredApkFilename(data.apk.filename);
      setApkSize(data.apk.formattedSize);
      setSha256(data.apk.sha256);
      setApkUrl(data.app?.apkUrl || `/api/downloads/${encodeURIComponent(slug || 'app')}/${encodeURIComponent(data.apk.version)}`);
      setLastUpdated(new Date().toISOString().slice(0, 10));
      onNotice(
        'ok',
        `Verified APK stored (${data.apk.formattedSize}). SHA-256 checksum generated automatically.`
      );
      if (data.app) {
        await onSaved(data.app);
      }
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'APK upload failed.');
    } finally {
      setUploadingApk(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = mode === 'create' ? '/api/admin/apps' : `/api/admin/apps/${initialApp!.id}`;
      const method = mode === 'create' ? 'POST' : 'PUT';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name,
          slug: mode === 'create' ? slug || slugifyName(name) : slug,
          category,
          tagline,
          shortDescription,
          fullDescription: fullDescription || shortDescription,
          iconUrl,
          screenshots,
          features: splitLines(featuresText),
          languages: splitComma(languagesText),
          technologies: splitComma(technologiesText),
          backendArchitecture,
          releaseStatus,
          version,
          lastUpdated,
          minAndroid,
          apkSize,
          apkUrl: storedApkFilename && mode === 'create'
            ? `/api/downloads/${encodeURIComponent(slug || slugifyName(name))}/${encodeURIComponent(version || '1.0.0')}`
            : apkUrl,
          storedApkFilename,
          sha256,
          playStoreUrl,
          packageId,
          initialReleaseNotes,
          published,
          featured,
          downloadAvailable,
          offlineCapable,
        }),
      });
      const data = (await res.json()) as { app?: AppRecord; error?: string };
      if (!res.ok || !data.app) throw new Error(data.error || 'Could not save application.');
      onNotice('ok', `${data.app.name} saved successfully.`);
      await onSaved(data.app);
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-6 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <AppIcon src={iconUrl} name={name || 'New App'} size="md" />
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              {mode === 'create' ? 'Add New Android Application' : `Edit ${initialApp?.name}`}
            </h2>
            <p className="text-xs text-[#A7B3C5]">
              All fields persist on the server and update /apps and /downloads immediately when published.
            </p>
          </div>
        </div>
        {mode === 'edit' && initialApp && onDeleted && (
          <button
            type="button"
            onClick={() => void onDeleted(initialApp)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/25 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/10 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete App
          </button>
        )}
      </div>

      {/* Core identity */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs text-[#A7B3C5] mb-1">App Name *</label>
          <input
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (mode === 'create' && !slug) setSlug(slugifyName(e.target.value));
            }}
            placeholder="e.g. Family Ledger"
            className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs text-[#A7B3C5] mb-1">URL Slug *</label>
          <input
            required
            disabled={mode === 'edit'}
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase())}
            placeholder="family-ledger"
            className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm font-mono text-white disabled:opacity-60 focus:border-emerald-400 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs text-[#A7B3C5] mb-1">Category *</label>
          <input
            required
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs text-[#A7B3C5] mb-1">Publication / Release Status</label>
          <select
            value={releaseStatus}
            onChange={(e) => setReleaseStatus(e.target.value as ReleaseStatus)}
            className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt} className="bg-[#071426]">
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs text-[#A7B3C5] mb-1">Short Description</label>
        <textarea
          rows={2}
          required
          value={shortDescription}
          onChange={(e) => setShortDescription(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-xs text-[#A7B3C5] mb-1">Full Description</label>
        <textarea
          rows={3}
          value={fullDescription}
          onChange={(e) => setFullDescription(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
        />
      </div>

      {/* Icon & Screenshots */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-4 border-t border-white/[0.06]">
        <div>
          <label className="block text-xs text-[#A7B3C5] mb-1">App Icon (URL or PNG/JPG/WebP Upload)</label>
          <div className="flex gap-2">
            <input
              value={iconUrl}
              onChange={(e) => setIconUrl(e.target.value)}
              placeholder="/uploads/... or https://..."
              className="flex-1 min-w-0 rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
            />
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs text-white hover:bg-white/[0.06] cursor-pointer shrink-0">
              <Upload className="h-3.5 w-3.5" />
              {uploadingImage ? '...' : 'Upload'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadImageFile(file, 'icon');
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>

        <div>
          <label className="block text-xs text-[#A7B3C5] mb-1">App Screenshots (PNG/JPG/WebP)</label>
          <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 bg-[#071426] px-3 py-2 text-xs text-[#A7B3C5] hover:text-white cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            Add screenshot ({screenshots.length} uploaded)
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadImageFile(file, 'screenshot');
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>

      {/* Version, Android min, Play Store & APK */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-4 border-t border-white/[0.06]">
        <div>
          <label className="block text-xs text-[#A7B3C5] mb-1">Version Number</label>
          <input
            value={version}
            onChange={(e) => setVersion(e.target.value)}
            placeholder="e.g. 1.0.0"
            className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm font-mono text-white focus:border-emerald-400 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs text-[#A7B3C5] mb-1">Minimum Android Version</label>
          <input
            value={minAndroid}
            onChange={(e) => setMinAndroid(e.target.value)}
            placeholder="e.g. Android 8.0+"
            className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs text-[#A7B3C5] mb-1">Package ID</label>
          <input
            value={packageId}
            onChange={(e) => setPackageId(e.target.value)}
            placeholder="e.g. online.vashivdigital.familyledger"
            className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-xs font-mono text-white focus:border-emerald-400 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs text-[#A7B3C5] mb-1">Last Updated Date</label>
          <input
            value={lastUpdated}
            onChange={(e) => setLastUpdated(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs text-[#A7B3C5] mb-1">Google Play Store URL (https://)</label>
          <input
            value={playStoreUrl}
            onChange={(e) => setPlayStoreUrl(e.target.value)}
            placeholder="https://play.google.com/store/apps/details?id=..."
            className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-xs font-mono text-white focus:border-emerald-400 focus:outline-none"
          />
        </div>

        {/* Direct Signed APK upload */}
        <div className="sm:col-span-2 rounded-xl border border-emerald-500/20 bg-[#071426] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-white">Signed Android APK Package</p>
              <p className="text-[11px] text-[#A7B3C5]">
                Upload a signed .apk (up to 150 MB). The server verifies the ZIP/APK signature and computes SHA-256 automatically.
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer shrink-0">
              <Upload className="h-3.5 w-3.5" />
              {uploadingApk ? 'Uploading APK...' : 'Upload .apk'}
              <input
                type="file"
                accept=".apk,application/vnd.android.package-archive"
                className="hidden"
                disabled={uploadingApk}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadSignedApk(file);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] text-[#A7B3C5] mb-1">APK URL (auto-set on upload or external https://)</label>
              <input
                value={apkUrl}
                onChange={(e) => setApkUrl(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0D1B2A] px-3 py-1.5 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#A7B3C5] mb-1">APK File Size</label>
              <input
                value={apkSize}
                onChange={(e) => setApkSize(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0D1B2A] px-3 py-1.5 text-xs text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-[#A7B3C5] mb-1">SHA-256 Checksum (64 hex chars)</label>
            <input
              value={sha256}
              onChange={(e) => setSha256(e.target.value)}
              placeholder="Auto-computed upon .apk upload or enter manually"
              className="w-full rounded-lg border border-white/10 bg-[#0D1B2A] px-3 py-1.5 text-xs font-mono text-white"
            />
          </div>
        </div>
      </div>

      {/* Features, languages, tech */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs text-[#A7B3C5] mb-1">Features (one per line)</label>
          <textarea
            rows={4}
            value={featuresText}
            onChange={(e) => setFeaturesText(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
          />
        </div>
        <div className="space-y-4">
          <div>
            <label className="block text-xs text-[#A7B3C5] mb-1">Supported Languages (comma-separated)</label>
            <input
              value={languagesText}
              onChange={(e) => setLanguagesText(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#A7B3C5] mb-1">Technologies (comma-separated)</label>
            <input
              value={technologiesText}
              onChange={(e) => setTechnologiesText(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-xs text-white"
            />
          </div>
        </div>
      </div>

      {mode === 'create' && (
        <div>
          <label className="block text-xs text-[#A7B3C5] mb-1">Initial Release Notes (optional)</label>
          <textarea
            rows={2}
            value={initialReleaseNotes}
            onChange={(e) => setInitialReleaseNotes(e.target.value)}
            placeholder="First public release summary..."
            className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-xs text-white"
          />
        </div>
      )}

      {/* Publication toggles */}
      <div className="flex flex-wrap gap-6 pt-4 border-t border-white/[0.06] text-xs text-white">
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} className="accent-emerald-500" />
          Publish on /apps &amp; /downloads
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="accent-emerald-500" />
          Featured on homepage
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={downloadAvailable}
            onChange={(e) => setDownloadAvailable(e.target.checked)}
            className="accent-emerald-500"
          />
          Enable official APK download button
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={offlineCapable}
            onChange={(e) => setOfflineCapable(e.target.checked)}
            className="accent-emerald-500"
          />
          Offline-capable design
        </label>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="rounded-lg bg-emerald-500 px-6 py-2.5 text-sm font-semibold text-[#05121F] hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
      >
        {saving ? 'Saving...' : mode === 'create' ? 'Create Application' : 'Save Changes'}
      </button>
    </form>
  );
};
