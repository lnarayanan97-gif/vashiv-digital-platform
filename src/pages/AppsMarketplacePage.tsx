import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useAppCatalog } from '../context/AppCatalogContext.tsx';
import { useSEO } from '../hooks/useSEO.ts';
import { AppCard } from '../components/AppCard.tsx';
import type { ReleaseStatus } from '../types.ts';

const STATUS_FILTERS: Array<'All' | ReleaseStatus> = [
  'All',
  'Available on Google Play',
  'Official APK Available',
  'Testing',
  'In Development',
  'Coming Soon',
];

export const AppsMarketplacePage: React.FC = () => {
  const { apps, loading, error } = useAppCatalog();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<'All' | ReleaseStatus>('All');

  useSEO({
    title: 'Our Android Apps — Marketplace',
    description:
      'Browse the official Vashiv Digital Android application marketplace including Family Ledger, Vayora, Explore Tenkasi, Skill Bridge, and Namma Ooru.',
    canonicalPath: '/apps',
  });

  const categories = useMemo(() => {
    const set = new Set<string>();
    apps.forEach((a) => set.add(a.category));
    return ['All', ...Array.from(set)];
  }, [apps]);

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return apps.filter((app) => {
      const matchesCategory = selectedCategory === 'All' || app.category === selectedCategory;
      const matchesStatus = selectedStatus === 'All' || app.releaseStatus === selectedStatus;
      const matchesQuery =
        !q ||
        app.name.toLowerCase().includes(q) ||
        app.shortDescription.toLowerCase().includes(q) ||
        app.category.toLowerCase().includes(q) ||
        app.features.some((f) => f.toLowerCase().includes(q)) ||
        app.languages.some((l) => l.toLowerCase().includes(q));
      return matchesCategory && matchesStatus && matchesQuery;
    });
  }, [apps, query, selectedCategory, selectedStatus]);

  const resetFilters = () => {
    setQuery('');
    setSelectedCategory('All');
    setSelectedStatus('All');
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <p className="text-sm font-medium text-emerald-300">Application Marketplace</p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold tracking-tight text-white">
          Our Android Apps
        </h1>
        <p className="mt-4 text-base text-[#A7B3C5] leading-relaxed">
          Official product directory for Vashiv Digital. Release statuses update independently as each
          application progresses from development and testing to Google Play and verified APK
          distribution.
        </p>
      </div>

      {/* Search & filter controls */}
      <div className="mt-10 space-y-5 rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-5 sm:p-6">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A7B3C5]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search apps, features, categories, or languages..."
            aria-label="Search applications"
            className="w-full rounded-lg border border-white/10 bg-[#071426] py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-[#A7B3C5]/60 focus:border-emerald-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A7B3C5] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-[#A7B3C5]">Category:</span>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-emerald-500 text-[#05121F]'
                    : 'bg-white/[0.04] text-[#A7B3C5] hover:bg-white/[0.09] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-white/[0.06]">
          <span className="mr-1 text-xs text-[#A7B3C5]">Release status:</span>
          {STATUS_FILTERS.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setSelectedStatus(status)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                selectedStatus === status
                  ? 'bg-white text-[#071426]'
                  : 'bg-white/[0.04] text-[#A7B3C5] hover:bg-white/[0.09] hover:text-white'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Results count */}
      <div className="mt-8 flex items-center justify-between text-xs text-[#A7B3C5]">
        <span className="tabular-nums">
          Showing {filteredApps.length} of {apps.length} applications
        </span>
        {(query || selectedCategory !== 'All' || selectedStatus !== 'All') && (
          <button
            type="button"
            onClick={resetFilters}
            className="text-emerald-300 hover:text-emerald-200 font-medium cursor-pointer"
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Grid */}
      {error && (
        <div className="mt-6 rounded-xl border border-amber-400/25 bg-amber-500/10 p-5 text-sm text-amber-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 rounded-2xl border border-white/[0.06] bg-[#0D1B2A] animate-pulse" />
          ))}
        </div>
      ) : filteredApps.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-12 text-center">
          <h2 className="font-display text-xl font-bold text-white">No matching applications</h2>
          <p className="mt-2 text-sm text-[#A7B3C5]">
            No apps currently match the selected search or status filter.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#05121F] hover:bg-emerald-400 cursor-pointer"
          >
            Show all applications
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredApps.map((app) => (
            <AppCard key={app.id} app={app} />
          ))}
        </div>
      )}
    </div>
  );
};
