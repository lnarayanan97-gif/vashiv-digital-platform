import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AppWindow,
  Archive,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  HardDriveDownload,
  Image as ImageIcon,
  LayoutDashboard,
  Link2,
  LogOut,
  Plus,
  Settings,
  Sparkles,
  Tag,
  ToggleRight,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAppCatalog } from '../context/AppCatalogContext.tsx';
import { useSEO } from '../hooks/useSEO.ts';
import { AppIcon } from '../components/AppIcon.tsx';
import { AdminAuthScreen } from '../components/admin/AdminAuthScreen.tsx';
import { AdminAppForm } from '../components/admin/AdminAppForm.tsx';
import { AabVaultSection } from '../components/admin/AabVaultSection.tsx';
import type {
  AdminAuthState,
  AppRecord,
  EnquiryRecord,
  EnquiryStatus,
  ReleaseStatus,
  StoredApkRecord,
  WebsiteSettings,
} from '../types.ts';

type AdminSection =
  | 'dashboard'
  | 'manage-apps'
  | 'add-app'
  | 'upload-apk'
  | 'aab-vault'
  | 'screenshots'
  | 'icons'
  | 'versions'
  | 'play-links'
  | 'release-notes'
  | 'publish'
  | 'downloads'
  | 'settings';

const MENU_ITEMS: Array<{ id: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'manage-apps', label: 'Manage Applications', icon: AppWindow },
  { id: 'add-app', label: 'Add New App', icon: Plus },
  { id: 'upload-apk', label: 'Upload APK', icon: Upload },
  { id: 'aab-vault', label: 'AAB Backup Vault', icon: Archive },
  { id: 'screenshots', label: 'App Screenshots', icon: ImageIcon },
  { id: 'icons', label: 'App Icons', icon: Sparkles },
  { id: 'versions', label: 'Version Management', icon: Tag },
  { id: 'play-links', label: 'Google Play Store Links', icon: Link2 },
  { id: 'release-notes', label: 'Release Notes', icon: FileText },
  { id: 'publish', label: 'Publish / Unpublish', icon: ToggleRight },
  { id: 'downloads', label: 'Download Management', icon: HardDriveDownload },
  { id: 'settings', label: 'Website Settings', icon: Settings },
];

const STATUS_OPTIONS: ReleaseStatus[] = [
  'Coming Soon',
  'In Development',
  'Testing',
  'Available on Google Play',
  'Official APK Available',
];

const ENQUIRY_STATUSES: EnquiryStatus[] = ['New', 'Reviewed', 'Replied', 'Archived'];

interface OverviewData {
  totalApps: number;
  publishedApps: number;
  draftApps: number;
  apkReadyApps: number;
  playStoreApps: number;
  totalDownloads: number;
  storedApksCount: number;
  aabBackupsCount?: number;
  newEnquiries: number;
  totalEnquiries: number;
  storageMode: string;
  envOverride: boolean;
}

export const AdminPage: React.FC = () => {
  const { adminToken, setAdminToken, refreshApps, refreshPublicConfig } = useAppCatalog();
  const [authState, setAuthState] = useState<AdminAuthState | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [section, setSection] = useState<AdminSection>('dashboard');
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [adminApps, setAdminApps] = useState<AppRecord[]>([]);
  const [storedApks, setStoredApks] = useState<StoredApkRecord[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [settings, setSettings] = useState<WebsiteSettings | null>(null);

  const [selectedAppId, setSelectedAppId] = useState<string>('');
  const [editingApp, setEditingApp] = useState<AppRecord | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  // Dedicated Upload APK form
  const [apkFile, setApkFile] = useState<File | null>(null);
  const [apkVersion, setApkVersion] = useState('');
  const [apkMinAndroid, setApkMinAndroid] = useState('Android 8.0+');
  const [apkNotes, setApkNotes] = useState('');
  const [apkEnableDownload, setApkEnableDownload] = useState(true);
  const [uploadingApk, setUploadingApk] = useState(false);

  // Dedicated Release Note form
  const [relVersion, setRelVersion] = useState('');
  const [relDate, setRelDate] = useState(new Date().toISOString().slice(0, 10));
  const [relNotes, setRelNotes] = useState('');
  const [relSetCurrent, setRelSetCurrent] = useState(true);

  useSEO({
    title: 'Admin Dashboard — Vashiv Digital',
    description: 'Authenticated application management dashboard for Vashiv Digital.',
    canonicalPath: '/admin',
  });

  const showNotice = useCallback((kind: 'ok' | 'err', text: string) => {
    setNotice({ kind, text });
  }, []);

  const loadAuthState = useCallback(async () => {
    setAuthLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
      const res = await fetch('/api/admin/auth-state', { headers });
      if (res.ok) {
        const data = (await res.json()) as AdminAuthState;
        setAuthState(data);
        if (!data.authenticated && adminToken) setAdminToken(null);
      }
    } finally {
      setAuthLoading(false);
    }
  }, [adminToken, setAdminToken]);

  const loadAll = useCallback(async (token: string) => {
    const headers = { Authorization: `Bearer ${token}` };
    const [ovRes, appsRes, apksRes, enqRes, setRes] = await Promise.all([
      fetch('/api/admin/overview', { headers }),
      fetch('/api/admin/apps', { headers }),
      fetch('/api/admin/apks', { headers }),
      fetch('/api/admin/enquiries', { headers }),
      fetch('/api/admin/settings', { headers }),
    ]);

    if (ovRes.ok) setOverview((await ovRes.json()) as OverviewData);
    if (appsRes.ok) {
      const d = (await appsRes.json()) as { apps: AppRecord[] };
      setAdminApps(d.apps);
      setSelectedAppId((prev) => prev || d.apps[0]?.id || '');
    }
    if (apksRes.ok) {
      const d = (await apksRes.json()) as { apks: StoredApkRecord[] };
      setStoredApks(d.apks);
    }
    if (enqRes.ok) {
      const d = (await enqRes.json()) as { enquiries: EnquiryRecord[] };
      setEnquiries(d.enquiries);
    }
    if (setRes.ok) {
      const d = (await setRes.json()) as { settings: WebsiteSettings };
      setSettings(d.settings);
    }
  }, []);

  useEffect(() => {
    void loadAuthState();
  }, [loadAuthState]);

  useEffect(() => {
    if (adminToken && authState?.authenticated) {
      void loadAll(adminToken);
    }
  }, [adminToken, authState?.authenticated, loadAll]);

  const selectedApp = adminApps.find((a) => a.id === selectedAppId) || adminApps[0] || null;

  const handleLogout = async () => {
    if (adminToken) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    setAdminToken(null);
    setAuthState((prev) => (prev ? { ...prev, authenticated: false, adminEmail: null } : null));
    setEditingApp(null);
  };

  const quickUpdateApp = async (appId: string, patch: Partial<AppRecord>, message?: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/apps/${appId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(patch),
    });
    const data = (await res.json()) as { app?: AppRecord; error?: string };
    if (!res.ok) {
      showNotice('err', data.error || 'Update failed.');
      return;
    }
    await loadAll(adminToken);
    await refreshApps();
    if (message) showNotice('ok', message);
  };

  const deleteApp = async (app: AppRecord) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/apps/${app.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (!res.ok) {
      showNotice('err', 'Could not delete application.');
      return;
    }
    setEditingApp(null);
    await loadAll(adminToken);
    await refreshApps();
    showNotice('ok', `${app.name} deleted.`);
  };

  const handleDedicatedApkUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !selectedApp || !apkFile) {
      showNotice('err', 'Select an application and a signed .apk file first.');
      return;
    }
    setUploadingApk(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/upload-apk', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/vnd.android.package-archive',
          'X-Apk-Filename': encodeURIComponent(apkFile.name),
          'X-App-Id': selectedApp.id,
          'X-Apk-Version': encodeURIComponent(apkVersion || '1.0.0'),
          'X-Apk-Min-Android': encodeURIComponent(apkMinAndroid),
          'X-Apk-Notes': encodeURIComponent(apkNotes || `Release ${apkVersion || '1.0.0'}`),
          'X-Apk-Enable-Download': String(apkEnableDownload),
        },
        body: apkFile,
      });
      const data = (await res.json()) as { apk?: StoredApkRecord; error?: string };
      if (!res.ok || !data.apk) throw new Error(data.error || 'APK upload failed.');
      setApkFile(null);
      setApkNotes('');
      await loadAll(adminToken);
      await refreshApps();
      showNotice(
        'ok',
        `Uploaded ${data.apk.originalName} (${data.apk.formattedSize}) for ${selectedApp.name}. SHA-256: ${data.apk.sha256.slice(0, 16)}…`
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'APK upload failed.');
    } finally {
      setUploadingApk(false);
    }
  };

  const handleUploadImageForApp = async (app: AppRecord, file: File, target: 'icon' | 'screenshot') => {
    if (!adminToken) return;
    if (file.size > 4 * 1024 * 1024) {
      showNotice('err', 'Image must be smaller than 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await fetch('/api/admin/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ dataUrl: reader.result }),
        });
        const data = (await res.json()) as { url?: string; error?: string };
        if (!res.ok || !data.url) throw new Error(data.error || 'Upload failed.');
        if (target === 'icon') {
          await quickUpdateApp(app.id, { iconUrl: data.url }, `${app.name} icon updated.`);
        } else {
          await quickUpdateApp(
            app.id,
            { screenshots: [...app.screenshots, data.url] },
            `Screenshot added to ${app.name}.`
          );
        }
      } catch (err) {
        showNotice('err', err instanceof Error ? err.message : 'Image upload failed.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddReleaseNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !selectedApp) return;
    const res = await fetch(`/api/admin/apps/${selectedApp.id}/releases`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        version: relVersion,
        releaseDate: relDate,
        notes: relNotes,
        isCurrent: relSetCurrent,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showNotice('err', data.error || 'Failed to add release notes.');
      return;
    }
    setRelVersion('');
    setRelNotes('');
    await loadAll(adminToken);
    await refreshApps();
    showNotice('ok', `Release notes published for ${selectedApp.name}.`);
  };

  const handleDeleteStoredApk = async (apk: StoredApkRecord) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/apks/${apk.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (!res.ok) {
      showNotice('err', 'Failed to remove stored APK.');
      return;
    }
    await loadAll(adminToken);
    await refreshApps();
    showNotice('ok', `Removed ${apk.originalName} from storage.`);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !settings) return;
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(settings),
    });
    const data = (await res.json()) as { settings?: WebsiteSettings; error?: string };
    if (!res.ok) {
      showNotice('err', data.error || 'Could not save settings.');
      return;
    }
    if (data.settings) setSettings(data.settings);
    await refreshPublicConfig();
    showNotice('ok', 'Website settings saved.');
  };

  const handleUpdateEnquiry = async (id: string, status: EnquiryStatus) => {
    if (!adminToken) return;
    await fetch(`/api/admin/enquiries/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status }),
    });
    await loadAll(adminToken);
  };

  const handleExport = async () => {
    if (!adminToken) return;
    const res = await fetch('/api/admin/export', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vashiv-digital-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedHash(value);
      window.setTimeout(() => setCopiedHash(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center text-sm text-[#A7B3C5]">
        Checking administrator session...
      </div>
    );
  }

  if (!authState?.authenticated || !adminToken) {
    return (
      <AdminAuthScreen
        authState={authState}
        onAuthenticated={(token, email) => {
          setAdminToken(token);
          setAuthState((prev) => ({
            configured: true,
            envOverride: Boolean(prev?.envOverride),
            envEmailRequired: Boolean(prev?.envEmailRequired),
            authenticated: true,
            adminEmail: email,
          }));
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Top admin bar */}
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium text-emerald-300">
            Vashiv Digital Admin · Signed in as {authState.adminEmail || 'admin'}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
            {MENU_ITEMS.find((m) => m.id === section)?.label || 'Dashboard'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/apps"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-white hover:bg-white/[0.07]"
          >
            <Globe className="h-3.5 w-3.5" />
            View Public Site
          </Link>
          <button
            type="button"
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-white hover:bg-white/[0.07] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-[#A7B3C5] hover:text-white hover:bg-white/[0.07] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      <div className="mt-7 grid grid-cols-1 gap-7 lg:grid-cols-12">
        {/* 12-item Sidebar Navigation */}
        <aside className="lg:col-span-3">
          <nav
            aria-label="Admin sections"
            className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0 rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-2"
          >
            {MENU_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    if (item.id !== 'manage-apps') setEditingApp(null);
                    setNotice(null);
                  }}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer text-left ${
                    active
                      ? 'bg-emerald-500 text-[#05121F] font-semibold'
                      : 'text-[#A7B3C5] hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace */}
        <div className="lg:col-span-9 space-y-6">
          {notice && (
            <div
              role="status"
              className={`rounded-xl border px-4 py-3 text-xs ${
                notice.kind === 'ok'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                  : 'border-red-400/30 bg-red-500/10 text-red-200'
              }`}
            >
              {notice.text}
            </div>
          )}

          {/* 1. DASHBOARD */}
          {section === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                {[
                  { label: 'Total Apps', value: overview?.totalApps ?? adminApps.length },
                  { label: 'Published', value: overview?.publishedApps ?? 0 },
                  { label: 'Signed APKs Ready', value: overview?.apkReadyApps ?? 0 },
                  { label: 'Total Downloads', value: overview?.totalDownloads ?? 0 },
                  { label: 'Google Play Linked', value: overview?.playStoreApps ?? 0 },
                  { label: 'Hidden / Drafts', value: overview?.draftApps ?? 0 },
                  { label: 'Stored APK Files', value: overview?.storedApksCount ?? storedApks.length },
                  { label: 'AAB Vault Backups', value: overview?.aabBackupsCount ?? 0 },
                  { label: 'New Enquiries', value: overview?.newEnquiries ?? 0 },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl border border-white/[0.08] bg-[#0D1B2A] p-4">
                    <p className="text-xs text-[#A7B3C5]">{stat.label}</p>
                    <p className="mt-1.5 font-display text-2xl font-bold text-white tabular-nums">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-white">Quick Actions</h2>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setSection('add-app')}
                    className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#05121F] hover:bg-emerald-400 cursor-pointer"
                  >
                    + Add New App
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('upload-apk')}
                    className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                  >
                    Upload Signed APK
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('aab-vault')}
                    className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                  >
                    AAB Backup Vault
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('publish')}
                    className="rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-white hover:bg-white/[0.07] cursor-pointer"
                  >
                    Manage Publishing
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('settings')}
                    className="rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-white hover:bg-white/[0.07] cursor-pointer"
                  >
                    Website Settings &amp; Enquiries
                  </button>
                </div>
                <p className="pt-3 border-t border-white/[0.06] text-xs text-[#A7B3C5]">
                  Storage backend: <span className="font-mono text-white">{overview?.storageMode || 'local-disk'}</span>
                  {' · '}
                  Auth source:{' '}
                  <span className="text-white">
                    {overview?.envOverride ? 'ADMIN_PASSWORD env secret' : 'Server scrypt hash (store.json)'}
                  </span>
                </p>
              </div>
            </div>
          )}

          {/* 2. MANAGE APPLICATIONS */}
          {section === 'manage-apps' &&
            (editingApp ? (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => setEditingApp(null)}
                  className="text-xs font-medium text-emerald-300 hover:text-emerald-200 cursor-pointer"
                >
                  ← Back to all applications
                </button>
                <AdminAppForm
                  mode="edit"
                  initialApp={editingApp}
                  token={adminToken}
                  onNotice={showNotice}
                  onSaved={async (updated) => {
                    await loadAll(adminToken);
                    await refreshApps();
                    setEditingApp(updated);
                  }}
                  onDeleted={deleteApp}
                />
              </div>
            ) : (
              <div className="space-y-3">
                {adminApps.map((app) => (
                  <div
                    key={app.id}
                    className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <AppIcon src={app.iconUrl} name={app.name} size="md" />
                      <div className="min-w-0">
                        <h3 className="font-display font-bold text-white truncate">{app.name}</h3>
                        <p className="text-xs text-[#A7B3C5] truncate">
                          /apps/{app.slug} · {app.releaseStatus} · {app.version}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#A7B3C5]">
                          {app.published ? 'Published' : 'Unpublished'} ·{' '}
                          {app.downloadAvailable ? 'APK Download Enabled' : 'No Public APK'} ·{' '}
                          {app.downloadCount} downloads
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingApp(app)}
                        className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-[#05121F] hover:bg-emerald-400 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void quickUpdateApp(
                            app.id,
                            { published: !app.published },
                            `${app.name} is now ${!app.published ? 'published' : 'unpublished'}.`
                          )
                        }
                        className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/[0.07] cursor-pointer"
                      >
                        {app.published ? 'Unpublish' : 'Publish'}
                      </button>
                      {app.published && (
                        <Link
                          to={`/apps/${app.slug}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#A7B3C5] hover:text-white"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ))}

          {/* 3. ADD NEW APP */}
          {section === 'add-app' && (
            <AdminAppForm
              mode="create"
              token={adminToken}
              onNotice={showNotice}
              onSaved={async (created) => {
                await loadAll(adminToken);
                await refreshApps();
                setSelectedAppId(created.id);
                setSection('manage-apps');
                setEditingApp(created);
              }}
            />
          )}

          {/* 4. UPLOAD APK */}
          {section === 'upload-apk' && (
            <form
              onSubmit={(e) => void handleDedicatedApkUpload(e)}
              className="rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-6 space-y-5"
            >
              <div>
                <h2 className="font-display text-xl font-bold text-white">Upload Signed Android APK</h2>
                <p className="mt-1 text-xs text-[#A7B3C5]">
                  Files are streamed straight to server storage (<span className="font-mono">data/apks/</span>), checked for valid Android ZIP/APK headers, hashed with SHA-256, and automatically attached to the selected app&apos;s release history.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-[#A7B3C5] mb-1">Target Application</label>
                  <select
                    value={selectedApp?.id || ''}
                    onChange={(e) => setSelectedAppId(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white"
                  >
                    {adminApps.map((app) => (
                      <option key={app.id} value={app.id} className="bg-[#071426]">
                        {app.name} ({app.version})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#A7B3C5] mb-1">New Version Number *</label>
                  <input
                    required
                    value={apkVersion}
                    onChange={(e) => setApkVersion(e.target.value)}
                    placeholder="e.g. 1.0.0"
                    className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A7B3C5] mb-1">Minimum Android Version</label>
                  <input
                    value={apkMinAndroid}
                    onChange={(e) => setApkMinAndroid(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A7B3C5] mb-1">Select Signed .apk File (max 150 MB)</label>
                  <input
                    type="file"
                    required
                    accept=".apk,application/vnd.android.package-archive"
                    onChange={(e) => setApkFile(e.target.files?.[0] || null)}
                    className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-1.5 text-xs text-white file:mr-3 file:rounded-md file:border-0 file:bg-emerald-500 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#05121F]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#A7B3C5] mb-1">Release Notes</label>
                <textarea
                  rows={3}
                  value={apkNotes}
                  onChange={(e) => setApkNotes(e.target.value)}
                  placeholder="Describe improvements, fixes, or new modules in this release..."
                  className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={apkEnableDownload}
                  onChange={(e) => setApkEnableDownload(e.target.checked)}
                  className="accent-emerald-500"
                />
                Immediately enable public official download button (and set status to Official APK Available)
              </label>

              <button
                type="submit"
                disabled={uploadingApk || !apkFile}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-2.5 text-sm font-semibold text-[#05121F] hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                {uploadingApk ? 'Validating & Uploading APK...' : 'Upload & Publish APK'}
              </button>
            </form>
          )}

          {/* 4b. AAB BACKUP VAULT (Super Admin only, private storage) */}
          {section === 'aab-vault' && (
            <AabVaultSection
              token={adminToken}
              apps={adminApps}
              onNotice={showNotice}
              onChanged={async () => {
                await loadAll(adminToken);
              }}
            />
          )}

          {/* 5. APP SCREENSHOTS */}
          {section === 'screenshots' && selectedApp && (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <select
                  value={selectedApp.id}
                  onChange={(e) => setSelectedAppId(e.target.value)}
                  className="rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white"
                >
                  {adminApps.map((app) => (
                    <option key={app.id} value={app.id} className="bg-[#071426]">
                      {app.name} ({app.screenshots.length} screenshots)
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#05121F] hover:bg-emerald-400 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  Upload Screenshot
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadImageForApp(selectedApp, f, 'screenshot');
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              {selectedApp.screenshots.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#A7B3C5]">
                  No screenshots uploaded yet for {selectedApp.name}.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  {selectedApp.screenshots.map((url) => (
                    <div key={url} className="relative overflow-hidden rounded-xl border border-white/10 bg-[#071426]">
                      <img src={url} alt={`${selectedApp.name} screenshot`} className="h-48 w-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          void quickUpdateApp(
                            selectedApp.id,
                            { screenshots: selectedApp.screenshots.filter((s) => s !== url) },
                            'Screenshot removed.'
                          )
                        }
                        className="absolute right-2 top-2 rounded-lg bg-black/75 p-1.5 text-red-300 hover:text-red-200 cursor-pointer"
                        aria-label="Remove screenshot"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 6. APP ICONS */}
          {section === 'icons' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {adminApps.map((app) => (
                <div
                  key={app.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-5"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <AppIcon src={app.iconUrl} name={app.name} size="lg" />
                    <div className="min-w-0">
                      <p className="font-display font-bold text-white truncate">{app.name}</p>
                      <p className="text-[11px] font-mono text-[#A7B3C5] truncate">
                        {app.iconUrl || 'Default fallback icon'}
                      </p>
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-white hover:bg-white/[0.07] cursor-pointer shrink-0">
                    <Upload className="h-3.5 w-3.5" />
                    Replace
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadImageForApp(app, f, 'icon');
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              ))}
            </div>
          )}

          {/* 7. VERSION MANAGEMENT */}
          {section === 'versions' && selectedApp && (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-6 space-y-5">
              <select
                value={selectedApp.id}
                onChange={(e) => setSelectedAppId(e.target.value)}
                className="rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white"
              >
                {adminApps.map((app) => (
                  <option key={app.id} value={app.id} className="bg-[#071426]">
                    {app.name} — Current: {app.version}
                  </option>
                ))}
              </select>

              <div className="divide-y divide-white/[0.07] border-y border-white/[0.07]">
                {selectedApp.releases.length === 0 ? (
                  <p className="py-8 text-sm text-[#A7B3C5]">
                    No release history recorded yet for {selectedApp.name}. Upload an APK or publish release notes to add a version.
                  </p>
                ) : (
                  selectedApp.releases.map((rel) => (
                    <div key={rel.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="text-sm font-mono font-semibold text-white">
                          v{rel.version}{' '}
                          {rel.isCurrent && <span className="ml-2 text-xs font-sans text-emerald-300">Current</span>}
                        </p>
                        <p className="text-xs text-[#A7B3C5]">
                          {rel.releaseDate} {rel.fileSize ? `· ${rel.fileSize}` : ''}
                        </p>
                        <p className="mt-1 text-xs text-[#A7B3C5]">{rel.notes}</p>
                        {rel.sha256 && (
                          <p className="mt-1 font-mono text-[10.5px] text-[#A7B3C5] break-all">
                            SHA-256: {rel.sha256}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {!rel.isCurrent && (
                          <button
                            type="button"
                            onClick={async () => {
                              const r = await fetch(`/api/admin/apps/${selectedApp.id}/releases/${rel.id}/activate`, {
                                method: 'POST',
                                headers: { Authorization: `Bearer ${adminToken}` },
                              });
                              if (r.ok) {
                                await loadAll(adminToken);
                                await refreshApps();
                                showNotice('ok', `Set v${rel.version} as current version.`);
                              }
                            }}
                            className="rounded-lg border border-emerald-500/35 px-3 py-1 text-xs text-emerald-300 hover:bg-emerald-500/15 cursor-pointer"
                          >
                            Set Current
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await fetch(`/api/admin/apps/${selectedApp.id}/releases/${rel.id}`, {
                              method: 'DELETE',
                              headers: { Authorization: `Bearer ${adminToken}` },
                            });
                            if (r.ok) {
                              await loadAll(adminToken);
                              await refreshApps();
                              showNotice('ok', `Deleted v${rel.version} entry.`);
                            }
                          }}
                          className="rounded-lg border border-red-400/25 p-1.5 text-red-300 hover:bg-red-500/10 cursor-pointer"
                          aria-label="Delete release entry"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 8. GOOGLE PLAY STORE LINKS */}
          {section === 'play-links' && (
            <div className="space-y-4">
              {adminApps.map((app) => (
                <PlayLinkRow
                  key={app.id}
                  app={app}
                  onSave={(url) => quickUpdateApp(app.id, { playStoreUrl: url }, `${app.name} Play Store link saved.`)}
                />
              ))}
            </div>
          )}

          {/* 9. RELEASE NOTES */}
          {section === 'release-notes' && selectedApp && (
            <form
              onSubmit={(e) => void handleAddReleaseNote(e)}
              className="rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-6 space-y-4"
            >
              <h2 className="font-display text-xl font-bold text-white">Publish Release Notes</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <select
                  value={selectedApp.id}
                  onChange={(e) => setSelectedAppId(e.target.value)}
                  className="rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white"
                >
                  {adminApps.map((app) => (
                    <option key={app.id} value={app.id} className="bg-[#071426]">
                      {app.name}
                    </option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Version (e.g. 1.1.0)"
                  value={relVersion}
                  onChange={(e) => setRelVersion(e.target.value)}
                  className="rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm font-mono text-white"
                />
                <input
                  type="date"
                  value={relDate}
                  onChange={(e) => setRelDate(e.target.value)}
                  className="rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white"
                />
              </div>
              <textarea
                required
                rows={4}
                placeholder="Write changelog / release notes for users..."
                value={relNotes}
                onChange={(e) => setRelNotes(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white"
              />
              <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={relSetCurrent}
                  onChange={(e) => setRelSetCurrent(e.target.checked)}
                  className="accent-emerald-500"
                />
                Set as current displayed version
              </label>
              <button
                type="submit"
                className="rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-[#05121F] hover:bg-emerald-400 cursor-pointer"
              >
                Publish Release Notes
              </button>
            </form>
          )}

          {/* 10. PUBLISH / UNPUBLISH */}
          {section === 'publish' && (
            <div className="space-y-3">
              {adminApps.map((app) => (
                <div
                  key={app.id}
                  className="rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <AppIcon src={app.iconUrl} name={app.name} size="sm" />
                    <div>
                      <p className="font-display font-bold text-white">{app.name}</p>
                      <p className="text-xs text-[#A7B3C5]">/apps/{app.slug}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <select
                      value={app.releaseStatus}
                      onChange={(e) =>
                        void quickUpdateApp(
                          app.id,
                          { releaseStatus: e.target.value as ReleaseStatus },
                          `${app.name} status updated.`
                        )
                      }
                      className="rounded-lg border border-white/15 bg-[#071426] px-2.5 py-1.5 text-white"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt} className="bg-[#071426]">
                          {opt}
                        </option>
                      ))}
                    </select>
                    <label className="flex items-center gap-1.5 text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={app.published}
                        onChange={(e) =>
                          void quickUpdateApp(app.id, { published: e.target.checked }, `${app.name} visibility updated.`)
                        }
                        className="accent-emerald-500"
                      />
                      Published
                    </label>
                    <label className="flex items-center gap-1.5 text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={app.featured}
                        onChange={(e) =>
                          void quickUpdateApp(app.id, { featured: e.target.checked }, `${app.name} featured state updated.`)
                        }
                        className="accent-emerald-500"
                      />
                      Featured
                    </label>
                    <label className="flex items-center gap-1.5 text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={app.downloadAvailable}
                        disabled={!app.apkUrl && !app.storedApkFilename}
                        onChange={(e) =>
                          void quickUpdateApp(
                            app.id,
                            { downloadAvailable: e.target.checked },
                            `${app.name} download state updated.`
                          )
                        }
                        className="accent-emerald-500 disabled:opacity-40"
                      />
                      APK Download
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 11. DOWNLOAD MANAGEMENT */}
          {section === 'downloads' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-6">
                <h2 className="font-display text-xl font-bold text-white">Stored APK Packages ({storedApks.length})</h2>
                <p className="mt-1 text-xs text-[#A7B3C5]">
                  Packages uploaded through this dashboard are stored inside <span className="font-mono text-white">data/apks/</span> with server-verified SHA-256 checksums.
                </p>

                {storedApks.length === 0 ? (
                  <p className="py-8 text-sm text-[#A7B3C5]">
                    No signed APK packages have been uploaded yet. Use the Upload APK section to add one.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-white/[0.07]">
                    {storedApks.map((apk) => (
                      <div key={apk.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white">
                            {apk.originalName}{' '}
                            <span className="font-mono text-xs text-emerald-300">v{apk.version}</span>
                          </p>
                          <p className="text-xs text-[#A7B3C5]">
                            {apk.appName || 'Unlinked'} · {apk.formattedSize} ·{' '}
                            {new Date(apk.uploadedAt).toLocaleString()}
                          </p>
                          <p className="mt-1 font-mono text-[10.5px] text-[#A7B3C5] break-all">
                            SHA-256: {apk.sha256}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void copyText(apk.sha256)}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-white hover:bg-white/[0.07] cursor-pointer"
                          >
                            {copiedHash === apk.sha256 ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                            {copiedHash === apk.sha256 ? 'Copied' : 'Copy SHA'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteStoredApk(apk)}
                            className="rounded-lg border border-red-400/25 p-1.5 text-red-300 hover:bg-red-500/10 cursor-pointer"
                            aria-label="Delete APK file"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 12. WEBSITE SETTINGS & ENQUIRIES */}
          {section === 'settings' && settings && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => void handleSaveSettings(e)}
                className="rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-6 space-y-4"
              >
                <h2 className="font-display text-xl font-bold text-white">Website Settings</h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs text-[#A7B3C5] mb-1">Site Title</label>
                    <input
                      value={settings.siteTitle}
                      onChange={(e) => setSettings({ ...settings, siteTitle: e.target.value })}
                      className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#A7B3C5] mb-1">Company Tagline</label>
                    <input
                      value={settings.tagline}
                      onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                      className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#A7B3C5] mb-1">Publisher Name</label>
                    <input
                      value={settings.publisherName}
                      onChange={(e) => setSettings({ ...settings, publisherName: e.target.value })}
                      className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#A7B3C5] mb-1">Public Support / Business Email</label>
                    <input
                      value={settings.contactEmail}
                      onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                      placeholder="contact@vashivdigital.online"
                      className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#A7B3C5] mb-1">WhatsApp Business Number (optional)</label>
                    <input
                      value={settings.whatsappNumber}
                      onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })}
                      placeholder="+91..."
                      className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#A7B3C5] mb-1">GitHub URL</label>
                    <input
                      value={settings.socialGithub}
                      onChange={(e) => setSettings({ ...settings, socialGithub: e.target.value })}
                      className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#A7B3C5] mb-1">LinkedIn URL</label>
                    <input
                      value={settings.socialLinkedin}
                      onChange={(e) => setSettings({ ...settings, socialLinkedin: e.target.value })}
                      className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#A7B3C5] mb-1">X / YouTube URL</label>
                    <input
                      value={settings.socialYoutube}
                      onChange={(e) => setSettings({ ...settings, socialYoutube: e.target.value })}
                      placeholder="YouTube URL"
                      className="w-full rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-[#05121F] hover:bg-emerald-400 cursor-pointer"
                >
                  Save Settings
                </button>
              </form>

              {/* Submitted Business Enquiries Inbox */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-6 space-y-4">
                <h2 className="font-display text-xl font-bold text-white">
                  Business Enquiries ({enquiries.length})
                </h2>
                {enquiries.length === 0 ? (
                  <p className="text-sm text-[#A7B3C5]">No enquiries received yet.</p>
                ) : (
                  <div className="divide-y divide-white/[0.07]">
                    {enquiries.map((enq) => (
                      <div key={enq.id} className="py-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-white text-sm">{enq.name}</p>
                            <p className="text-xs text-[#A7B3C5]">
                              {enq.email} · {enq.projectType} · {new Date(enq.createdAt).toLocaleString()}
                            </p>
                          </div>
                          <select
                            value={enq.status}
                            onChange={(e) => void handleUpdateEnquiry(enq.id, e.target.value as EnquiryStatus)}
                            className="rounded-lg border border-white/15 bg-[#071426] px-2.5 py-1 text-xs text-white"
                          >
                            {ENQUIRY_STATUSES.map((st) => (
                              <option key={st} value={st} className="bg-[#071426]">
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                        <p className="text-xs text-[#A7B3C5] leading-relaxed whitespace-pre-line">{enq.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const PlayLinkRow: React.FC<{ app: AppRecord; onSave: (url: string) => Promise<void> }> = ({
  app,
  onSave,
}) => {
  const [url, setUrl] = useState(app.playStoreUrl || '');
  const [saving, setSaving] = useState(false);

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-5 space-y-3">
      <div className="flex items-center gap-3">
        <AppIcon src={app.iconUrl} name={app.name} size="sm" />
        <div>
          <p className="font-display font-bold text-white">{app.name}</p>
          <p className="text-xs text-[#A7B3C5]">{app.packageId || 'No package ID configured'}</p>
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://play.google.com/store/apps/details?id=..."
          className="flex-1 rounded-lg border border-white/10 bg-[#071426] px-3 py-2 text-xs font-mono text-white"
        />
        <button
          type="button"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            await onSave(url.trim());
            setSaving(false);
          }}
          className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#05121F] hover:bg-emerald-400 cursor-pointer shrink-0"
        >
          {saving ? 'Saving...' : 'Save Link'}
        </button>
      </div>
    </div>
  );
};
