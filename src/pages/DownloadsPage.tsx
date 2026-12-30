import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAppCatalog } from '../context/AppCatalogContext.tsx';
import { useSEO } from '../hooks/useSEO.ts';
import { AppIcon } from '../components/AppIcon.tsx';
import { formatReleaseStatusTone, isSafeHref } from '../lib/safeUrl.ts';
import type { AppRecord } from '../types.ts';

export const DownloadsPage: React.FC = () => {
  const { apps, loading } = useAppCatalog();
  const [copiedHash, setCopiedHash] = useState<string | null>(null);
  const [confirmApp, setConfirmApp] = useState<{
    app: AppRecord;
    version: string;
    sha256: string;
    fileSize: string;
    downloadHref: string;
  } | null>(null);

  useSEO({
    title: 'Official App Download Centre',
    description:
      'Download official signed Android APK releases and access verified Google Play Store listings from Vashiv Digital with SHA-256 integrity checks.',
    canonicalPath: '/downloads',
  });

  const handleCopy = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHash(hash);
      setTimeout(() => setCopiedHash(null), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const openSideloadConfirm = (app: AppRecord) => {
    const downloadHref = `/api/downloads/${encodeURIComponent(app.slug)}/${encodeURIComponent(app.version || 'current')}`;
    setConfirmApp({
      app,
      version: app.version,
      sha256: app.sha256,
      fileSize: app.apkSize,
      downloadHref,
    });
  };

  const apkReadyApps = apps.filter((a) => a.downloadAvailable && isSafeHref(a.apkUrl));
  const playReadyApps = apps.filter((a) => isSafeHref(a.playStoreUrl));

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <p className="text-sm font-medium text-emerald-300">Official Publisher · Vashiv Digital</p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold tracking-tight text-white">
          Official App Download Centre
        </h1>
        <p className="mt-4 text-base text-[#A7B3C5] leading-relaxed">
          Verified Google Play Store listings and signed Android APK distributions published directly by
          Vashiv Digital. Unsigned development builds are never distributed here, and download controls
          activate strictly when an official signed package URL is configured.
        </p>
      </div>

      {/* Summary strip */}
      <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-white/[0.08] bg-[#0D1B2A] p-5">
          <p className="text-xs text-[#A7B3C5]">Listed applications</p>
          <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums">{apps.length}</p>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-[#0D1B2A] p-5">
          <p className="text-xs text-[#A7B3C5]">Google Play listings active</p>
          <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums">{playReadyApps.length}</p>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-[#0D1B2A] p-5">
          <p className="text-xs text-[#A7B3C5]">Verified signed APKs available</p>
          <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums">{apkReadyApps.length}</p>
        </div>
      </div>

      {/* Sideloading security advisory */}
      <div className="mt-8 flex items-start gap-3.5 rounded-2xl border border-amber-400/20 bg-amber-500/[0.06] p-5">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
        <div className="text-sm text-[#A7B3C5] leading-relaxed">
          <p className="font-semibold text-white">APK Sideloading &amp; Verification Notice</p>
          <p className="mt-1">
            Installing Android applications outside Google Play requires enabling &ldquo;Install unknown
            apps&rdquo; on your device. Only download APKs directly from{' '}
            <span className="text-white">vashivdigital.online</span> and verify the published SHA-256
            checksum before installing.
          </p>
        </div>
      </div>

      {/* Release list */}
      <div className="mt-10 space-y-6">
        {loading ? (
          <div className="h-56 rounded-2xl bg-[#0D1B2A] animate-pulse" />
        ) : (
          apps.map((app) => {
            const hasPlayStore = isSafeHref(app.playStoreUrl);
            const hasApk = app.downloadAvailable && isSafeHref(app.apkUrl);
            return (
              <section
                id={app.slug}
                key={app.id}
                className="scroll-mt-24 rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-6 sm:p-7"
              >
                <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex items-start gap-4 min-w-0">
                    <AppIcon src={app.iconUrl} name={app.name} size="lg" />
                    <div className="min-w-0">
                      <h2 className="font-display text-2xl font-bold text-white">
                        <Link to={`/apps/${app.slug}`} className="hover:text-emerald-300 transition-colors">
                          {app.name}
                        </Link>
                      </h2>
                      <p className="mt-1 text-xs text-[#A7B3C5]">
                        {app.category}
                        <span className="mx-2 text-white/25" aria-hidden="true">·</span>
                        Publisher: Vashiv Digital
                      </p>
                      <p className={`mt-1.5 text-xs font-medium ${formatReleaseStatusTone(app.releaseStatus)}`}>
                        {app.releaseStatus}
                      </p>
                    </div>
                  </div>

                  {/* Action controls */}
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    {hasPlayStore ? (
                      <a
                        href={app.playStoreUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-[#05121F] hover:bg-emerald-400 transition-colors whitespace-nowrap"
                      >
                        Google Play Store
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <span className="rounded-lg border border-white/[0.08] bg-white/[0.02] px-3.5 py-2 text-xs text-[#A7B3C5] whitespace-nowrap">
                        Play Store link pending release
                      </span>
                    )}

                    {hasApk ? (
                      <button
                        type="button"
                        onClick={() => openSideloadConfirm(app)}
                        className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download Official APK
                      </button>
                    ) : (
                      <span className="rounded-lg border border-white/[0.08] bg-white/[0.02] px-3.5 py-2 text-xs text-[#A7B3C5] whitespace-nowrap">
                        No signed APK published yet
                      </span>
                    )}
                  </div>
                </div>

                {/* Metadata table */}
                <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-white/[0.06] pt-5 sm:grid-cols-4 text-sm">
                  <div>
                    <dt className="text-xs text-[#A7B3C5]">Current version</dt>
                    <dd className="mt-1 font-mono font-medium text-white tabular-nums">{app.version}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#A7B3C5]">APK file size</dt>
                    <dd className="mt-1 font-medium text-white tabular-nums">{app.apkSize}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#A7B3C5]">Release date</dt>
                    <dd className="mt-1 font-medium text-white tabular-nums">{app.lastUpdated}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#A7B3C5]">Minimum Android</dt>
                    <dd className="mt-1 font-medium text-white">{app.minAndroid}</dd>
                  </div>
                </dl>

                {/* SHA-256 checksum row */}
                {app.sha256 && (
                  <div className="mt-5 flex flex-col gap-2 rounded-xl bg-[#071426] p-4 sm:flex-row sm:items-center sm:justify-between border border-white/[0.06]">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        SHA-256 Integrity Checksum
                      </p>
                      <p className="mt-1 font-mono text-xs text-[#A7B3C5] break-all">{app.sha256}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopy(app.sha256)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/[0.07] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedHash === app.sha256 ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* Release history */}
                {app.releases.length > 0 && (
                  <div className="mt-5 pt-5 border-t border-white/[0.06]">
                    <h3 className="text-xs font-semibold text-white">Version History &amp; Release Notes</h3>
                    <div className="mt-3 space-y-3">
                      {app.releases.map((rel) => (
                        <div key={rel.id} className="rounded-lg bg-[#071426]/60 p-3.5 text-xs">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="font-mono font-semibold text-white tabular-nums">
                              v{rel.version}
                            </span>
                            <span className="text-[#A7B3C5] tabular-nums">{rel.releaseDate}</span>
                            {rel.fileSize && <span className="text-[#A7B3C5]">{rel.fileSize}</span>}
                            {rel.isCurrent && <span className="text-emerald-300 font-medium">Current</span>}
                          </div>
                          <p className="mt-1.5 text-[#A7B3C5] leading-relaxed">{rel.notes}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            );
          })
        )}
      </div>

      {/* Sideloading confirmation modal */}
      {confirmApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0D1B2A] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-white">
                  Confirm APK Download
                </h2>
                <p className="mt-1 text-xs text-[#A7B3C5]">
                  {confirmApp.app.name} · v{confirmApp.version} · Publisher: Vashiv Digital
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmApp(null)}
                aria-label="Close download confirmation"
                className="rounded-lg p-1 text-[#A7B3C5] hover:bg-white/[0.06] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 text-sm text-[#A7B3C5] leading-relaxed">
              You are about to download an Android APK file directly from Vashiv Digital&apos;s
              configured release storage. Always verify the package checksum before installing.
            </p>

            {confirmApp.sha256 && (
              <div className="mt-4 rounded-lg bg-[#071426] p-3 border border-white/[0.06]">
                <p className="text-[11px] font-medium text-emerald-300">SHA-256</p>
                <p className="mt-1 font-mono text-[11px] text-[#A7B3C5] break-all">{confirmApp.sha256}</p>
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmApp(null)}
                className="rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-white hover:bg-white/[0.07] cursor-pointer"
              >
                Cancel
              </button>
              <a
                href={confirmApp.downloadHref}
                onClick={() => setConfirmApp(null)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#05121F] hover:bg-emerald-400"
              >
                <Download className="h-3.5 w-3.5" />
                Proceed to Download
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
