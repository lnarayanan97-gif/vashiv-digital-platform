import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download, ExternalLink } from 'lucide-react';
import type { AppRecord } from '../types.ts';
import { AppIcon } from './AppIcon.tsx';
import { formatReleaseStatusTone, isSafeHref } from '../lib/safeUrl.ts';

interface AppCardProps {
  app: AppRecord;
}

export const AppCard: React.FC<AppCardProps> = ({ app }) => {
  const hasPlayStore = isSafeHref(app.playStoreUrl);
  const hasApk = app.downloadAvailable && isSafeHref(app.apkUrl);

  return (
    <article className="group flex h-full flex-col rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-6 transition-colors hover:border-emerald-500/30">
      <div className="flex items-start gap-4">
        <AppIcon src={app.iconUrl} name={app.name} size="lg" />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-xl font-bold text-white tracking-tight truncate">
            <Link to={`/apps/${app.slug}`} className="hover:text-emerald-300 transition-colors">
              {app.name}
            </Link>
          </h3>
          <p className="mt-1 text-xs text-[#A7B3C5] truncate">{app.category}</p>
          <p className={`mt-1.5 text-xs font-medium ${formatReleaseStatusTone(app.releaseStatus)}`}>
            {app.releaseStatus}
            <span className="text-white/25 mx-1.5" aria-hidden="true">·</span>
            <span className="text-[#A7B3C5] font-normal font-mono tabular-nums">
              {app.version === 'Not yet released' ? 'Pre-release' : `v${app.version.replace(/^v/i, '')}`}
            </span>
          </p>
        </div>
      </div>

      <p className="mt-5 text-sm text-[#A7B3C5] leading-relaxed line-clamp-3">
        {app.shortDescription}
      </p>

      {/* Clean unboxed feature highlights */}
      <ul className="mt-5 space-y-1.5 text-[13px] text-white/85">
        {app.features.slice(0, 3).map((feature) => (
          <li key={feature} className="truncate">
            <span className="text-emerald-400 mr-2" aria-hidden="true">—</span>
            {feature}
          </li>
        ))}
      </ul>

      {/* Quiet unboxed metadata line */}
      <div className="mt-6 pt-4 border-t border-white/[0.06] flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#A7B3C5]">
        <span>{app.languages.join(' / ')}</span>
        <span aria-hidden="true">·</span>
        <span>Updated {app.lastUpdated}</span>
      </div>

      {/* Action buttons — strictly honest: never render live download/Play links when unconfigured */}
      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <Link
          to={`/apps/${app.slug}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#05121F] transition-colors hover:bg-emerald-400 whitespace-nowrap"
        >
          View Details
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>

        {hasPlayStore && (
          <a
            href={app.playStoreUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-white/[0.07] whitespace-nowrap"
          >
            Google Play
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}

        {hasApk && (
          <Link
            to={`/downloads#${app.slug}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Official APK
          </Link>
        )}
      </div>
    </article>
  );
};
