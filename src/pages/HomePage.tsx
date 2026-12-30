import React, { Suspense, lazy, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { useAppCatalog } from '../context/AppCatalogContext.tsx';
import { useSEO } from '../hooks/useSEO.ts';
import {
  CAPABILITY_STACK,
  ECOSYSTEM_DOMAINS,
  HERO_BACKDROP_PATH,
  WHY_VASHIV,
} from '../data/content.ts';
import { AndroidPhoneMockup } from '../components/AndroidPhoneMockup.tsx';
import { AppCard } from '../components/AppCard.tsx';
import { AppIcon } from '../components/AppIcon.tsx';

const MascotPlayground = lazy(() =>
  import('../components/MascotPlayground.tsx').then((m) => ({ default: m.MascotPlayground }))
);

export const HomePage: React.FC = () => {
  const { apps, loading } = useAppCatalog();
  const [heroPreviewSlug, setHeroPreviewSlug] = useState<string>('vayora');

  useSEO({
    title: 'Vashiv Digital — Android Apps & Software Engineering',
    description:
      'From native Android applications to custom software solutions, Vashiv Digital builds independent digital products focused on clarity, performance, and reliability.',
    canonicalPath: '/',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Vashiv Digital',
      url: 'https://www.vashivdigital.online/',
      description:
        'Official technology company website, Android application marketplace, and software engineering showcase of Vashiv Digital.',
    },
  });

  const featuredApps = apps.filter((a) => a.featured).slice(0, 4);
  const displayApps = featuredApps.length > 0 ? featuredApps : apps.slice(0, 4);
  const activePreviewApp = apps.find((a) => a.slug === heroPreviewSlug) || apps[0];

  return (
    <div>
      {/* A. Multi-Character Colorful Android Mascot Playground across top VASHIV DIGITAL hero */}
      <Suspense fallback={<div className="h-[215px] sm:h-[238px] lg:h-[250px] w-full bg-[#071426]" aria-hidden="true" />}>
        <MascotPlayground />
      </Suspense>

      {/* B. Hero Section */}
      <section className="relative overflow-hidden border-b border-white/[0.06] bg-[#071426]">
        <div className="absolute inset-0">
          <img
            src={HERO_BACKDROP_PATH}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover opacity-22"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#071426]/82 via-[#071426]/86 to-[#071426]" />
          <div className="absolute inset-0 bg-arch-grid opacity-45" />
        </div>

        <div className="relative mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-7 animate-rise">
              <p className="text-sm font-medium text-emerald-300 tracking-wide">
                Technology. Apps. Innovation.
              </p>
              <h1 className="mt-4 font-display text-[clamp(2.25rem,4.4vw,3.85rem)] font-bold leading-[1.08] tracking-tight text-white max-w-2xl">
                Building Digital Experiences. Creating Technology for Tomorrow.
              </h1>
              <p className="mt-6 max-w-xl text-base sm:text-lg text-[#A7B3C5] leading-relaxed">
                From powerful Android applications to intelligent software solutions, Vashiv Digital turns
                ideas into meaningful digital products.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/apps"
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-[#05121F] transition-colors hover:bg-emerald-400 whitespace-nowrap"
                >
                  Explore Our Apps
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.03] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/[0.08] whitespace-nowrap"
                >
                  Start a Project
                </Link>
              </div>

              {/* Interactive preview switcher */}
              {apps.length > 0 && (
                <div className="mt-10 pt-6 border-t border-white/[0.08]">
                  <p className="text-xs text-[#A7B3C5] mb-3">Preview our Android application interfaces</p>
                  <div className="flex flex-wrap gap-2">
                    {apps.slice(0, 4).map((app) => {
                      const active = (activePreviewApp?.slug || 'vayora') === app.slug;
                      return (
                        <button
                          key={app.slug}
                          type="button"
                          onClick={() => setHeroPreviewSlug(app.slug)}
                          className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/35'
                              : 'bg-white/[0.04] text-[#A7B3C5] hover:bg-white/[0.08] hover:text-white'
                          }`}
                        >
                          <AppIcon src={app.iconUrl} name={app.name} size="sm" className="!h-5 !w-5 !rounded-md" />
                          {app.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              <div className="relative flex items-center justify-center">
                {/* Secondary offset device visible on larger viewports */}
                <div className="hidden xl:block -mr-16 mt-14 opacity-70 scale-90">
                  <AndroidPhoneMockup
                    variant={activePreviewApp?.slug === 'family-ledger' ? 'vayora' : 'family-ledger'}
                    compact
                  />
                </div>
                <div className="relative z-10">
                  <AndroidPhoneMockup
                    variant={activePreviewApp?.previewKind || 'vayora'}
                    appName={activePreviewApp?.name}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* C. Company Overview */}
      <section className="mx-auto max-w-[1280px] px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
              An Independent Technology Brand. Built for Innovation.
            </h2>
            <p className="mt-4 text-sm text-emerald-300">
              Official Developer: Lakshmi Narayanan .N · Vashiv Digital
            </p>
          </div>
          <div className="lg:col-span-7 space-y-5 text-base text-[#A7B3C5] leading-relaxed">
            <p>
              Vashiv Digital is an independent technology and digital solutions company focused on
              developing practical Android applications, structured software products, modern websites,
              and tailored digital systems for individuals and businesses.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 pt-4 border-t border-white/[0.08] text-sm text-white">
              {[
                'Android Application Development',
                'Software Engineering',
                'Digital Product Development',
                'Web Application Development',
                'Business Technology Solutions',
              ].map((focus) => (
                <div key={focus} className="flex items-center gap-2.5">
                  <span className="h-1 w-1 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
                  <span>{focus}</span>
                </div>
              ))}
            </div>
            <div className="pt-2">
              <Link
                to="/about"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-300 hover:text-emerald-200 transition-colors"
              >
                Read about Vashiv Digital
                <ChevronRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* D. Our Technology Ecosystem */}
      <section className="border-y border-white/[0.06] bg-[#09182B]">
        <div className="mx-auto max-w-[1280px] px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Our Technology Ecosystem
            </h2>
            <p className="mt-3 text-base text-[#A7B3C5] leading-relaxed">
              Every product and client solution fits within six focused technology areas designed around
              real-world usage.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-x-10 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
            {ECOSYSTEM_DOMAINS.map((domain) => (
              <div
                key={domain.number}
                className="border-t border-white/[0.1] pt-5"
              >
                <span className="font-mono text-xs text-emerald-400 tabular-nums">{domain.number}.</span>
                <h3 className="mt-2 font-display text-xl font-bold text-white">{domain.title}</h3>
                <p className="mt-2.5 text-sm text-[#A7B3C5] leading-relaxed">{domain.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* E. Featured Applications */}
      <section className="mx-auto max-w-[1280px] px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Featured Applications
            </h2>
            <p className="mt-3 text-base text-[#A7B3C5] leading-relaxed">
              Each application displays its current verified release status. Direct APK downloads and
              Google Play links appear only once official releases are published.
            </p>
          </div>
          <Link
            to="/apps"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-300 hover:text-emerald-200 whitespace-nowrap shrink-0"
          >
            View all applications
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-72 rounded-2xl border border-white/[0.06] bg-[#0D1B2A] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            {displayApps.map((app) => (
              <AppCard key={app.id} app={app} />
            ))}
          </div>
        )}
      </section>

      {/* F. Technology & Development Capabilities */}
      <section className="border-y border-white/[0.06] bg-[#09182B]">
        <div className="mx-auto max-w-[1280px] px-4 py-20 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="font-display text-3xl font-bold tracking-tight text-white">
                Technology &amp; Development Capabilities
              </h2>
              <p className="mt-4 text-sm text-[#A7B3C5] leading-relaxed">
                Selected strictly from technologies used across our active Android and web
                implementations. Individual products adopt only the stack suited to their architecture.
              </p>
            </div>
            <div className="lg:col-span-8 divide-y divide-white/[0.07] border-t border-b border-white/[0.07]">
              {CAPABILITY_STACK.map((item) => (
                <div
                  key={item.name}
                  className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="font-medium text-white text-sm">{item.name}</span>
                  <span className="text-xs sm:text-sm text-[#A7B3C5]">{item.scope}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* G. Why Vashiv Digital? */}
      <section className="mx-auto max-w-[1280px] px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Why Vashiv Digital?
          </h2>
          <p className="mt-3 text-base text-[#A7B3C5]">
            Built on transparent release practices, clean software architecture, and steady product focus.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {WHY_VASHIV.map((reason) => (
            <div key={reason.number} className="space-y-2.5">
              <span className="font-mono text-xs text-emerald-400 tabular-nums">{reason.number}.</span>
              <h3 className="font-display text-lg font-bold text-white">{reason.title}</h3>
              <p className="text-sm text-[#A7B3C5] leading-relaxed">{reason.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* H. Final CTA */}
      <section className="border-t border-white/[0.06] bg-gradient-to-b from-[#0B1C30] to-[#071426]">
        <div className="mx-auto max-w-[1280px] px-4 py-20 sm:px-6 lg:px-8 text-center">
          <h2 className="mx-auto max-w-2xl font-display text-3xl sm:text-5xl font-bold tracking-tight text-white">
            Have an Idea? Let&apos;s Build It.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-[#A7B3C5] leading-relaxed">
            Explore our growing Android application ecosystem or get in touch to discuss an Android app,
            website, or custom software project.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/apps"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-[#05121F] transition-colors hover:bg-emerald-400 whitespace-nowrap"
            >
              Explore Products
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/[0.09] whitespace-nowrap"
            >
              Contact Vashiv Digital
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
