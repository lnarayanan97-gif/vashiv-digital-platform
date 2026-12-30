import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useSEO } from '../hooks/useSEO.ts';
import { BrandMark } from '../components/BrandMark.tsx';
import { WHY_VASHIV } from '../data/content.ts';

export const AboutPage: React.FC = () => {
  useSEO({
    title: 'About Vashiv Digital',
    description:
      'Learn about Vashiv Digital, an independent technology brand led by Lakshmi Narayanan .N focused on Android applications and software engineering.',
    canonicalPath: '/about',
  });

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-7">
          <p className="text-sm font-medium text-emerald-300">About Vashiv Digital</p>
          <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.1]">
            Engineering Ideas Into Digital Reality.
          </h1>
          <div className="mt-6 space-y-5 text-base text-[#A7B3C5] leading-relaxed">
            <p>
              Vashiv Digital is an independent technology and digital product development brand dedicated
              to building purposeful Android applications, software tools, and modern web platforms.
            </p>
            <p>
              Our work centers on real, everyday utility — from household finance organization and
              bilingual Tamil Nadu tourism platforms to career preparation tools and custom business
              software. Each application is architected independently so its storage, offline
              capability, and backend services match the exact needs of its users.
            </p>
            <p>
              We believe trust comes from transparency: publishing accurate development statuses,
              documenting only verified implemented features, shipping signed releases with integrity
              checksums, and maintaining direct support channels linked to our Google Play and web
              ecosystems.
            </p>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/apps"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-[#05121F] hover:bg-emerald-400"
            >
              Explore Our Apps
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/[0.07]"
            >
              Contact Vashiv Digital
            </Link>
          </div>
        </div>

        <aside className="lg:col-span-5">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-7">
            <div className="flex items-center gap-3">
              <BrandMark className="h-10 w-10" />
              <div>
                <p className="font-display text-lg font-bold text-white">Vashiv Digital</p>
                <p className="text-xs text-emerald-300">Technology. Apps. Innovation.</p>
              </div>
            </div>

            <dl className="mt-6 divide-y divide-white/[0.07] text-sm">
              <div className="py-3.5">
                <dt className="text-xs text-[#A7B3C5]">Official Developer</dt>
                <dd className="mt-1 font-semibold text-white">Lakshmi Narayanan .N</dd>
              </div>
              <div className="py-3.5">
                <dt className="text-xs text-[#A7B3C5]">Brand Identity</dt>
                <dd className="mt-1 font-medium text-white">Independent Technology &amp; Digital Product Brand</dd>
              </div>
              <div className="py-3.5">
                <dt className="text-xs text-[#A7B3C5]">Official Domain</dt>
                <dd className="mt-1 font-mono text-xs text-emerald-300">https://www.vashivdigital.online/</dd>
              </div>
              <div className="py-3.5">
                <dt className="text-xs text-[#A7B3C5]">Primary Focus</dt>
                <dd className="mt-1 text-white">
                  Android Application Development, Software Products, Modern Web Platforms &amp; Digital Solutions
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>

      {/* Principles */}
      <section className="mt-20 pt-14 border-t border-white/[0.07]">
        <h2 className="font-display text-3xl font-bold text-white">Engineering Principles</h2>
        <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {WHY_VASHIV.map((item) => (
            <div key={item.number} className="space-y-2">
              <span className="font-mono text-xs text-emerald-400 tabular-nums">{item.number}.</span>
              <h3 className="font-display text-lg font-bold text-white">{item.title}</h3>
              <p className="text-sm text-[#A7B3C5] leading-relaxed">{item.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
