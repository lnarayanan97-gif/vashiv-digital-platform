import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useSEO } from '../hooks/useSEO.ts';

export const NotFoundPage: React.FC = () => {
  useSEO({
    title: 'Page Not Found',
    description: 'The requested page could not be found on Vashiv Digital.',
  });

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-28 text-center sm:px-6 lg:px-8">
      <p className="font-mono text-sm text-emerald-400">404</p>
      <h1 className="mt-3 font-display text-4xl sm:text-5xl font-bold tracking-tight text-white">
        Page Not Found
      </h1>
      <p className="mx-auto mt-4 max-w-md text-sm text-[#A7B3C5] leading-relaxed">
        The link you followed may have moved or is no longer available. Explore our Android
        applications or return to the homepage.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-[#05121F] hover:bg-emerald-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>
        <Link
          to="/apps"
          className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/[0.07]"
        >
          Explore Our Apps
        </Link>
      </div>
    </div>
  );
};
