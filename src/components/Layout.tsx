import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { BrandMark } from './BrandMark.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { OfflineIndicator } from './OfflineIndicator.tsx';
import { useAppCatalog } from '../context/AppCatalogContext.tsx';

const PRIMARY_NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/apps', label: 'Our Apps', end: false },
  { to: '/downloads', label: 'Downloads', end: false },
  { to: '/services', label: 'Services', end: false },
  { to: '/projects', label: 'Projects', end: false },
  { to: '/about', label: 'About', end: false },
  { to: '/contact', label: 'Contact', end: false },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const { publicConfig } = useAppCatalog();

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

  const currentYear = new Date().getFullYear();

  return (
    <div className="flex min-h-screen flex-col bg-[#071426] text-white">
      {/* Three-zone top navigation bar */}
      <header className="sticky top-0 z-40 h-16 border-b border-white/[0.07] bg-[#071426]/88 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Brand mark & single-line wordmark */}
          <Link
            to="/"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 rounded-md"
          >
            <BrandMark className="h-7 w-7 shrink-0" />
            <span className="font-display text-[17px] font-bold tracking-tight text-white">
              Vashiv Digital
            </span>
          </Link>

          {/* Zone 2: Clean single-line text navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-6 text-[13.5px] font-medium text-[#A7B3C5]"
          >
            {PRIMARY_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                    isActive ? 'text-white' : 'hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {item.label}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-emerald-400"
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: Single primary action + mobile menu toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/apps"
              className="hidden sm:inline-flex items-center justify-center rounded-lg bg-emerald-500 px-4 py-2 text-[13px] font-semibold text-[#05121F] transition-colors hover:bg-emerald-400 whitespace-nowrap shrink-0"
            >
              Explore Our Apps
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-white hover:bg-white/[0.06] cursor-pointer"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {menuOpen && (
          <div className="lg:hidden border-b border-white/[0.08] bg-[#09192D] shadow-2xl">
            <nav aria-label="Mobile navigation" className="mx-auto max-w-[1280px] px-4 py-4 space-y-1">
              {PRIMARY_NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `block rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-emerald-500/12 text-emerald-300'
                        : 'text-[#A7B3C5] hover:bg-white/[0.05] hover:text-white'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="pt-3 mt-2 border-t border-white/[0.06] flex flex-wrap items-center gap-3">
                <Link
                  to="/apps"
                  className="inline-flex flex-1 min-w-[180px] items-center justify-center rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-[#05121F]"
                >
                  Explore Our Apps
                </Link>
                <PWAInstallButton />
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Quiet, structured footer */}
      <footer className="border-t border-white/[0.07] bg-[#061120]">
        <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
            <div className="md:col-span-4 space-y-4">
              <Link to="/" className="inline-flex items-center gap-2.5">
                <BrandMark className="h-7 w-7" />
                <span className="font-display text-lg font-bold tracking-tight text-white">
                  Vashiv Digital
                </span>
              </Link>
              <p className="text-sm text-[#A7B3C5] leading-relaxed max-w-xs">
                Technology. Apps. Innovation. An independent technology company building Android applications,
                software products, and modern web platforms.
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-3">
                <PWAInstallButton />
              </div>
            </div>

            <div className="md:col-span-2 space-y-3">
              <h3 className="text-xs font-semibold text-white">Ecosystem</h3>
              <ul className="space-y-2.5 text-sm text-[#A7B3C5]">
                <li><Link to="/apps" className="hover:text-white transition-colors">Our Apps</Link></li>
                <li><Link to="/downloads" className="hover:text-white transition-colors">Download Centre</Link></li>
                <li><Link to="/projects" className="hover:text-white transition-colors">Projects</Link></li>
                <li><Link to="/app-support" className="hover:text-white transition-colors">App Support</Link></li>
              </ul>
            </div>

            <div className="md:col-span-2 space-y-3">
              <h3 className="text-xs font-semibold text-white">Company</h3>
              <ul className="space-y-2.5 text-sm text-[#A7B3C5]">
                <li><Link to="/about" className="hover:text-white transition-colors">About Us</Link></li>
                <li><Link to="/services" className="hover:text-white transition-colors">Services</Link></li>
                <li><Link to="/contact" className="hover:text-white transition-colors">Contact</Link></li>
                <li><Link to="/admin" className="hover:text-white transition-colors">Admin Portal</Link></li>
              </ul>
            </div>

            <div className="md:col-span-2 space-y-3">
              <h3 className="text-xs font-semibold text-white">Legal</h3>
              <ul className="space-y-2.5 text-sm text-[#A7B3C5]">
                <li><Link to="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link></li>
                <li><Link to="/terms" className="hover:text-white transition-colors">Terms of Use</Link></li>
                <li><Link to="/app-privacy" className="hover:text-white transition-colors">App Privacy</Link></li>
              </ul>
            </div>

            <div className="md:col-span-2 space-y-3">
              <h3 className="text-xs font-semibold text-white">Publisher</h3>
              <p className="text-sm text-[#A7B3C5] leading-relaxed">
                Lakshmi Narayanan .N
                <br />
                Vashiv Digital
              </p>
              {publicConfig.contactEmail && (
                <a
                  href={`mailto:${publicConfig.contactEmail}`}
                  className="block text-sm text-emerald-300 hover:text-emerald-200 transition-colors break-all"
                >
                  {publicConfig.contactEmail}
                </a>
              )}
              {(publicConfig.social.github ||
                publicConfig.social.linkedin ||
                publicConfig.social.x ||
                publicConfig.social.youtube) && (
                <div className="pt-1 flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#A7B3C5]">
                  {publicConfig.social.github && (
                    <a href={publicConfig.social.github} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                      GitHub
                    </a>
                  )}
                  {publicConfig.social.linkedin && (
                    <a href={publicConfig.social.linkedin} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                      LinkedIn
                    </a>
                  )}
                  {publicConfig.social.x && (
                    <a href={publicConfig.social.x} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                      X
                    </a>
                  )}
                  {publicConfig.social.youtube && (
                    <a href={publicConfig.social.youtube} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                      YouTube
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="mt-12 flex flex-col gap-3 border-t border-white/[0.06] pt-6 text-xs text-[#A7B3C5] sm:flex-row sm:items-center sm:justify-between">
            <p>&copy; {currentYear} Vashiv Digital. Official website: vashivdigital.online</p>
            <p>Independent Android Application &amp; Software Engineering Brand</p>
          </div>
        </div>
      </footer>

      <OfflineIndicator />
    </div>
  );
};
