import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PROJECTS_SHOWCASE } from '../data/content.ts';
import { useAppCatalog } from '../context/AppCatalogContext.tsx';
import { useSEO } from '../hooks/useSEO.ts';
import { AppIcon } from '../components/AppIcon.tsx';
import { formatReleaseStatusTone } from '../lib/safeUrl.ts';

export const ProjectsPage: React.FC = () => {
  const { apps } = useAppCatalog();

  useSEO({
    title: 'Project Portfolio',
    description:
      'Explore Vashiv Digital products and software architecture projects across personal finance, tourism technology, career platforms, and web engineering.',
    canonicalPath: '/projects',
  });

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <p className="text-sm font-medium text-emerald-300">Product &amp; Engineering Showcase</p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold tracking-tight text-white">
          Project Portfolio
        </h1>
        <p className="mt-4 text-base text-[#A7B3C5] leading-relaxed">
          An honest overview of Vashiv Digital&apos;s own Android applications and internal software
          platforms. Confidential client data, private credentials, and unfinished modules are never
          published or misrepresented as completed launches.
        </p>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {PROJECTS_SHOWCASE.map((project) => {
          const linkedApp = project.appSlug ? apps.find((a) => a.slug === project.appSlug) : undefined;
          const displayStatus = linkedApp ? linkedApp.releaseStatus : project.status;

          return (
            <article
              key={project.slug}
              className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-7"
            >
              <div className="flex items-start gap-4">
                {project.iconUrl && (
                  <AppIcon src={project.iconUrl} name={project.title} size="md" />
                )}
                <div className="min-w-0">
                  <p className="text-xs text-[#A7B3C5]">{project.category}</p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-white">{project.title}</h2>
                  <p className={`mt-1 text-xs font-medium ${formatReleaseStatusTone(displayStatus)}`}>
                    {displayStatus}
                  </p>
                </div>
              </div>

              <p className="mt-5 text-sm text-[#A7B3C5] leading-relaxed">{project.description}</p>

              <ul className="mt-5 space-y-1.5 text-sm text-white/90">
                {project.highlights.map((item) => (
                  <li key={item}>
                    <span className="text-emerald-400 mr-2" aria-hidden="true">—</span>
                    {item}
                  </li>
                ))}
              </ul>

              <p className="mt-6 pt-4 border-t border-white/[0.06] text-xs text-[#A7B3C5]">
                <span className="text-white font-medium mr-1.5">Stack:</span>
                {project.technologies.join(' · ')}
              </p>

              <div className="mt-5">
                {project.appSlug ? (
                  <Link
                    to={`/apps/${project.appSlug}`}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-300 hover:text-emerald-200 transition-colors"
                  >
                    View application details
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <Link
                    to="/contact"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-300 hover:text-emerald-200 transition-colors"
                  >
                    Discuss a similar platform
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
