import React from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { useAppCatalog } from '../context/AppCatalogContext.tsx';
import { useSEO } from '../hooks/useSEO.ts';
import { AppIcon } from '../components/AppIcon.tsx';
import { AndroidPhoneMockup } from '../components/AndroidPhoneMockup.tsx';
import { formatReleaseStatusTone, isSafeHref } from '../lib/safeUrl.ts';

export const AppDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { apps, loading } = useAppCatalog();

  const app = apps.find((item) => item.slug === slug);
  const relatedApps = apps.filter((item) => item.slug !== slug).slice(0, 3);

  useSEO({
    title: app ? `${app.name} — ${app.category}` : 'Application Details',
    description:
      app?.shortDescription ||
      'Explore Android application details, verified release status, features, and support information from Vashiv Digital.',
    canonicalPath: `/apps/${slug || ''}`,
    jsonLd: app
      ? {
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: app.name,
          operatingSystem: 'Android',
          applicationCategory: app.category,
          description: app.shortDescription,
          author: {
            '@type': 'Organization',
            name: 'Vashiv Digital',
          },
          ...(app.version && app.version !== 'Not yet released' ? { softwareVersion: app.version } : {}),
        }
      : undefined,
  });

  if (loading) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="h-64 rounded-2xl bg-[#0D1B2A] animate-pulse" />
      </div>
    );
  }

  if (!app) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-24 text-center sm:px-6 lg:px-8">
        <h1 className="font-display text-3xl font-bold text-white">Application not found</h1>
        <p className="mt-3 text-sm text-[#A7B3C5]">
          This application listing is unavailable or has not been published.
        </p>
        <Link
          to="/apps"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-[#05121F] hover:bg-emerald-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Our Apps
        </Link>
      </div>
    );
  }

  const hasPlayStore = isSafeHref(app.playStoreUrl);
  const hasApk = app.downloadAvailable && isSafeHref(app.apkUrl);
  const validScreenshots = app.screenshots.filter((src) => isSafeHref(src));

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
      <Link
        to="/apps"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A7B3C5] hover:text-white transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Application Marketplace
      </Link>

      {/* Hero header */}
      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <AppIcon src={app.iconUrl} name={app.name} size="xl" />
            <div className="space-y-2">
              <p className="text-xs text-[#A7B3C5]">
                {app.category}
                <span className="mx-2 text-white/25" aria-hidden="true">·</span>
                <span className={`font-medium ${formatReleaseStatusTone(app.releaseStatus)}`}>
                  {app.releaseStatus}
                </span>
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white">
                {app.name}
              </h1>
              <p className="text-base sm:text-lg text-[#A7B3C5] max-w-2xl leading-relaxed">
                {app.tagline}
              </p>
            </div>
          </div>

          {/* Primary release action bar */}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            {hasPlayStore && (
              <a
                href={app.playStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-[#05121F] transition-colors hover:bg-emerald-400 whitespace-nowrap"
              >
                Get it on Google Play
                <ExternalLink className="h-4 w-4" />
              </a>
            )}
            {hasApk && (
              <Link
                to={`/downloads#${app.slug}`}
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-5 py-2.5 text-sm font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20 whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                Official APK Download
              </Link>
            )}
            {!hasPlayStore && !hasApk && (
              <div className="rounded-lg border border-white/10 bg-[#0D1B2A] px-4 py-2.5 text-sm text-[#A7B3C5]">
                Release status: <span className="font-medium text-white">{app.releaseStatus}</span> —
                Google Play &amp; official APK links will appear once published.
              </div>
            )}
            <Link
              to="/app-support"
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/[0.06] whitespace-nowrap"
            >
              App Support
            </Link>
          </div>

          {/* Overview */}
          <section className="mt-12 space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">Overview</h2>
            <p className="text-base text-[#A7B3C5] leading-relaxed">{app.fullDescription}</p>
          </section>

          {/* Features */}
          <section className="mt-12">
            <h2 className="font-display text-2xl font-bold text-white">Verified Features</h2>
            <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {app.features.map((feature) => (
                <li
                  key={feature}
                  className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-[#0D1B2A] p-4 text-sm text-white/90"
                >
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Screenshots or honest product preview note */}
          <section className="mt-12">
            <h2 className="font-display text-2xl font-bold text-white">
              {validScreenshots.length > 0 ? 'Application Screenshots' : 'Visual Preview'}
            </h2>
            {validScreenshots.length > 0 ? (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                {validScreenshots.map((src, index) => (
                  <div
                    key={src}
                    className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D1B2A]"
                  >
                    <img
                      src={src}
                      alt={`${app.name} screenshot ${index + 1}`}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-auto object-cover"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-[#A7B3C5] leading-relaxed">
                Verified device screenshots for {app.name} have not been uploaded yet. The device frame
                on this page shows an interface concept preview reflecting the planned feature modules —
                actual build screenshots will replace this once released.
              </p>
            )}
          </section>

          {/* Architecture & Technologies */}
          <section className="mt-12 rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-6">
            <h2 className="font-display text-xl font-bold text-white">Technical Architecture</h2>
            <p className="mt-2.5 text-sm text-[#A7B3C5] leading-relaxed">
              {app.backendArchitecture}
            </p>
            {app.technologies.length > 0 && (
              <p className="mt-4 pt-4 border-t border-white/[0.06] text-xs text-[#A7B3C5]">
                <span className="text-white font-medium mr-2">Technologies:</span>
                {app.technologies.join(' · ')}
              </p>
            )}
          </section>

          {/* Version History */}
          <section className="mt-12">
            <h2 className="font-display text-2xl font-bold text-white">Release History</h2>
            {app.releases.length === 0 ? (
              <p className="mt-3 text-sm text-[#A7B3C5]">
                No public releases have been published yet. Release notes and SHA-256 verification
                checksums will appear here for each official build.
              </p>
            ) : (
              <div className="mt-5 divide-y divide-white/[0.07] border-y border-white/[0.07]">
                {app.releases.map((rel) => (
                  <div key={rel.id} className="py-5 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                      <span className="font-mono font-semibold text-white tabular-nums">v{rel.version}</span>
                      <span className="text-xs text-[#A7B3C5] tabular-nums">{rel.releaseDate}</span>
                      {rel.isCurrent && (
                        <span className="text-xs font-medium text-emerald-300">Current release</span>
                      )}
                      {rel.fileSize && <span className="text-xs text-[#A7B3C5]">{rel.fileSize}</span>}
                    </div>
                    <p className="text-sm text-[#A7B3C5] leading-relaxed">{rel.notes}</p>
                    {rel.sha256 && (
                      <p className="font-mono text-[11px] text-[#A7B3C5] break-all">
                        SHA-256: {rel.sha256}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right column: device preview + release spec sheet */}
        <aside className="lg:col-span-4 space-y-8">
          <div className="flex justify-center rounded-2xl border border-white/[0.08] bg-[#09182B] p-6">
            <AndroidPhoneMockup variant={app.previewKind} appName={app.name} compact />
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-6">
            <h2 className="font-display text-lg font-bold text-white">Release Details</h2>
            <dl className="mt-4 divide-y divide-white/[0.06] text-sm">
              {[
                { label: 'Publisher', value: 'Vashiv Digital' },
                { label: 'Status', value: app.releaseStatus },
                { label: 'Version', value: app.version },
                { label: 'Last updated', value: app.lastUpdated },
                { label: 'Languages', value: app.languages.join(', ') },
                { label: 'Minimum Android', value: app.minAndroid },
                { label: 'APK size', value: app.apkSize },
                { label: 'Offline support', value: app.offlineCapable ? 'Offline-capable design' : 'Requires connectivity' },
              ].map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-4 py-3">
                  <dt className="text-[#A7B3C5]">{row.label}</dt>
                  <dd className="text-right font-medium text-white tabular-nums">{row.value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-5 pt-4 border-t border-white/[0.06] flex items-start gap-2.5 text-xs text-[#A7B3C5] leading-relaxed">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
              <span>
                Verify publisher authenticity and privacy commitments in our{' '}
                <Link to="/app-privacy" className="text-emerald-300 underline hover:text-emerald-200">
                  App Privacy Policy
                </Link>
                .
              </span>
            </div>
          </div>
        </aside>
      </div>

      {/* Related apps */}
      {relatedApps.length > 0 && (
        <section className="mt-20 pt-12 border-t border-white/[0.07]">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-bold text-white">More From Vashiv Digital</h2>
            <Link
              to="/apps"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-300 hover:text-emerald-200 whitespace-nowrap"
            >
              All apps
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
            {relatedApps.map((item) => (
              <Link
                key={item.id}
                to={`/apps/${item.slug}`}
                className="flex items-center gap-4 rounded-xl border border-white/[0.08] bg-[#0D1B2A] p-4 transition-colors hover:border-emerald-500/35"
              >
                <AppIcon src={item.iconUrl} name={item.name} size="md" />
                <div className="min-w-0">
                  <p className="font-display font-bold text-white truncate">{item.name}</p>
                  <p className="text-xs text-[#A7B3C5] truncate">{item.category}</p>
                  <p className={`mt-0.5 text-xs font-medium ${formatReleaseStatusTone(item.releaseStatus)}`}>
                    {item.releaseStatus}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
