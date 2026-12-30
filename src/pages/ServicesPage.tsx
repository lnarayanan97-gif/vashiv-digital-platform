import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { SERVICES_LIST } from '../data/content.ts';
import { useSEO } from '../hooks/useSEO.ts';

export const ServicesPage: React.FC = () => {
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  useSEO({
    title: 'Software & Android App Development Services',
    description:
      'Android app development, custom software engineering, website and web app development, UI/UX design, automation, SEO, branding, and maintenance by Vashiv Digital.',
    canonicalPath: '/services',
  });

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <p className="text-sm font-medium text-emerald-300">Capabilities &amp; Delivery</p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold tracking-tight text-white">
          Digital &amp; Engineering Services
        </h1>
        <p className="mt-4 text-base text-[#A7B3C5] leading-relaxed">
          From native Android applications to responsive websites and operational software, Vashiv
          Digital delivers practical engineering grounded in clear requirements and clean design.
        </p>
      </div>

      {/* Quick jump navigation */}
      <div className="mt-10 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedSlug(null)}
          className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
            selectedSlug === null
              ? 'bg-emerald-500 text-[#05121F]'
              : 'bg-white/[0.04] text-[#A7B3C5] hover:text-white'
          }`}
        >
          All Services ({SERVICES_LIST.length})
        </button>
        {SERVICES_LIST.map((service) => (
          <button
            key={service.slug}
            type="button"
            onClick={() => setSelectedSlug(service.slug)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
              selectedSlug === service.slug
                ? 'bg-emerald-500 text-[#05121F]'
                : 'bg-white/[0.04] text-[#A7B3C5] hover:text-white'
            }`}
          >
            {service.title}
          </button>
        ))}
      </div>

      {/* Service list */}
      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        {SERVICES_LIST.filter((s) => !selectedSlug || s.slug === selectedSlug).map((service) => (
          <article
            key={service.slug}
            id={service.slug}
            className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-7"
          >
            <div className="flex items-baseline justify-between gap-4">
              <span className="font-mono text-xs text-emerald-400 tabular-nums">{service.number}.</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-white">{service.title}</h2>
            <p className="mt-3 text-sm text-[#A7B3C5] leading-relaxed">{service.summary}</p>

            <div className="mt-5 pt-5 border-t border-white/[0.06]">
              <p className="text-xs font-semibold text-white">Key deliverables</p>
              <ul className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#A7B3C5]">
                {service.deliverables.map((item) => (
                  <li key={item}>
                    <span className="text-emerald-400 mr-1.5" aria-hidden="true">—</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <p className="mt-5 text-xs text-[#A7B3C5]">
              <span className="text-white font-medium">Ideal for:</span> {service.idealFor}
            </p>

            <div className="mt-auto pt-6">
              <Link
                to={`/contact?service=${encodeURIComponent(service.title)}`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-300 hover:text-emerald-200 transition-colors"
              >
                Enquire about {service.title}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </article>
        ))}
      </div>

      {/* Bottom CTA */}
      <div className="mt-16 rounded-2xl border border-white/[0.08] bg-[#09182B] p-8 sm:p-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Need a tailored software or Android solution?
          </h2>
          <p className="mt-2 text-sm text-[#A7B3C5] max-w-xl">
            Share your goals, timeline, and platform requirements to start a direct project discussion.
          </p>
        </div>
        <Link
          to="/contact"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-[#05121F] hover:bg-emerald-400 whitespace-nowrap shrink-0"
        >
          Start a Project
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
};
