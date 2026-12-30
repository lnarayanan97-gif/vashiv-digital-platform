import React from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Compass,
  FileText,
  MapPin,
  Shield,
  Users,
  Wallet,
  WifiOff,
} from 'lucide-react';
import type { AppRecord } from '../types.ts';

interface AndroidPhoneMockupProps {
  variant: AppRecord['previewKind'];
  appName?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Clean native-inspired Android UI interface preview.
 * Clearly labeled as a Product Interface Concept Preview — never presented as fabricated store screenshots.
 */
export const AndroidPhoneMockup: React.FC<AndroidPhoneMockupProps> = ({
  variant,
  appName,
  compact = false,
  className = '',
}) => {
  const renderScreen = () => {
    switch (variant) {
      case 'family-ledger':
        return (
          <div className="flex h-full flex-col bg-[#081829] p-4 text-left">
            <div className="flex items-center justify-between text-[11px] text-[#A7B3C5]">
              <span className="font-medium text-white">Family Ledger</span>
              <span>INR</span>
            </div>
            <div className="mt-4 rounded-xl bg-[#0D2337] p-3.5">
              <p className="text-[10px] text-[#A7B3C5]">Monthly Household Plan</p>
              <p className="mt-1 font-display text-lg font-bold text-white tabular-nums">Structured INR View</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-[10px] text-[#A7B3C5]">
                <div className="rounded-lg bg-[#081829]/80 p-2">
                  <p>Income</p>
                  <p className="mt-0.5 font-medium text-emerald-300">Tracked</p>
                </div>
                <div className="rounded-lg bg-[#081829]/80 p-2">
                  <p>Expenses</p>
                  <p className="mt-0.5 font-medium text-white">Daily</p>
                </div>
                <div className="rounded-lg bg-[#081829]/80 p-2">
                  <p>Savings</p>
                  <p className="mt-0.5 font-medium text-emerald-300">Goals</p>
                </div>
              </div>
            </div>
            <div className="mt-3 space-y-2">
              {['Household Groceries', 'Member-wise Entry', 'Monthly Report'].map((label) => (
                <div key={label} className="flex items-center justify-between rounded-lg bg-white/[0.04] px-3 py-2.5 text-[11px]">
                  <span className="flex items-center gap-2 text-white/90">
                    <Wallet className="h-3.5 w-3.5 text-emerald-400" />
                    {label}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#A7B3C5]" />
                </div>
              ))}
            </div>
            <div className="mt-auto pt-3 flex items-center justify-between border-t border-white/[0.06] text-[10px] text-[#A7B3C5]">
              <span>Offline-ready SQLite</span>
              <span className="text-emerald-300">Room DB</span>
            </div>
          </div>
        );

      case 'vayora':
        return (
          <div className="flex h-full flex-col bg-[#071A26] p-4 text-left">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-white">Vayora</span>
              <span className="text-emerald-300">EN / தமிழ்</span>
            </div>
            <div className="mt-4 rounded-xl bg-gradient-to-br from-[#0E313A] to-[#0B2232] p-3.5">
              <p className="text-[10px] text-emerald-200/80">Tamil Nadu Tourism</p>
              <p className="mt-1 font-display text-base font-bold text-white leading-snug">
                38 Districts. One Travel Guide.
              </p>
              <div className="mt-3 flex items-center gap-2 text-[10px] text-[#A7B3C5]">
                <WifiOff className="h-3 w-3 text-emerald-400" />
                <span>Offline travel information</span>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
              {[
                { icon: Compass, label: 'Trip Planner' },
                { icon: MapPin, label: 'District Maps' },
                { icon: Wallet, label: 'INR Budget' },
                { icon: BookOpen, label: 'Travel Diary' },
              ].map((item) => (
                <div key={item.label} className="rounded-lg bg-white/[0.04] p-2.5 text-white/90">
                  <item.icon className="h-3.5 w-3.5 text-emerald-400" />
                  <p className="mt-1.5 text-[10.5px] font-medium">{item.label}</p>
                </div>
              ))}
            </div>
            <div className="mt-auto pt-3 flex items-center justify-between border-t border-white/[0.06] text-[10px] text-[#A7B3C5]">
              <span className="flex items-center gap-1">
                <Shield className="h-3 w-3 text-emerald-400" />
                Emergency Info
              </span>
              <span>Cloudflare Edge</span>
            </div>
          </div>
        );

      case 'explore-tenkasi':
        return (
          <div className="flex h-full flex-col bg-[#081C21] p-4 text-left">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-white">Explore Tenkasi</span>
              <span className="text-emerald-300">தமிழ் / EN</span>
            </div>
            <div className="mt-4 rounded-xl bg-gradient-to-br from-[#0F362C] to-[#0A2229] p-3.5">
              <p className="text-[10px] text-emerald-200/80">Local Discovery</p>
              <p className="mt-1 font-display text-base font-bold text-white leading-snug">
                Navigate Tenkasi Offline
              </p>
              <p className="mt-1.5 text-[10px] text-[#A7B3C5]">
                Curated destination details and directory built for low-signal regions.
              </p>
            </div>
            <div className="mt-3 space-y-2">
              {['Destinations Guide', 'Places Directory', 'Interactive Maps', 'Day Itinerary Planner'].map((label) => (
                <div key={label} className="flex items-center gap-2.5 rounded-lg bg-white/[0.04] px-3 py-2 text-[11px] text-white/90">
                  <MapPin className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span>{label}</span>
                </div>
              ))}
            </div>
            <div className="mt-auto pt-3 flex items-center justify-between border-t border-white/[0.06] text-[10px] text-[#A7B3C5]">
              <span>Testing build</span>
              <span className="text-emerald-300">Offline-friendly</span>
            </div>
          </div>
        );

      case 'skill-bridge':
        return (
          <div className="flex h-full flex-col bg-[#0A182D] p-4 text-left">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-white">Skill Bridge</span>
              <span className="text-[#A7B3C5]">Careers</span>
            </div>
            <div className="mt-4 rounded-xl bg-[#112642] p-3.5">
              <p className="text-[10px] text-emerald-300">Career Toolkit</p>
              <p className="mt-1 font-display text-base font-bold text-white">Build. Prepare. Apply.</p>
              <p className="mt-1 text-[10px] text-[#A7B3C5]">Resume Builder with clean PDF export.</p>
            </div>
            <div className="mt-3 space-y-2">
              {[
                { icon: FileText, label: 'Resume Builder & PDF' },
                { icon: BookOpen, label: 'Academy & Assessments' },
                { icon: Briefcase, label: 'Jobs & Gulf Careers' },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2.5 rounded-lg bg-white/[0.04] px-3 py-2.5 text-[11px] text-white/90">
                  <item.icon className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
            <div className="mt-auto pt-3 flex items-center justify-between border-t border-white/[0.06] text-[10px] text-[#A7B3C5]">
              <span>Interview Prep</span>
              <span className="text-emerald-300">In Development</span>
            </div>
          </div>
        );

      case 'namma-ooru':
        return (
          <div className="flex h-full flex-col bg-[#081A2A] p-4 text-left">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-white">Namma Ooru</span>
              <span className="text-emerald-300">EN / தமிழ்</span>
            </div>
            <div className="mt-4 rounded-xl bg-[#10263B] p-3.5">
              <p className="text-[10px] text-[#A7B3C5]">Community Platform</p>
              <p className="mt-1 font-display text-base font-bold text-white leading-snug">
                Local Information Hub
              </p>
              <p className="mt-1.5 text-[10px] text-[#A7B3C5]">
                Early-stage product architecture focused on verified community modules.
              </p>
            </div>
            <div className="mt-4 flex-1 rounded-xl border border-dashed border-white/10 flex flex-col items-center justify-center p-4 text-center">
              <Users className="h-5 w-5 text-emerald-400/80" />
              <p className="mt-2 text-[11px] font-medium text-white">Modules in planning</p>
              <p className="mt-1 text-[10px] text-[#A7B3C5]">
                Verified features will be listed here once implemented.
              </p>
            </div>
            <div className="mt-auto pt-3 flex items-center justify-between border-t border-white/[0.06] text-[10px] text-[#A7B3C5]">
              <span>Status</span>
              <span>Coming Soon</span>
            </div>
          </div>
        );

      default:
        return (
          <div className="flex h-full flex-col items-center justify-center bg-[#081829] p-6 text-center">
            <Compass className="h-7 w-7 text-emerald-400" />
            <p className="mt-3 font-display text-base font-bold text-white">{appName || 'Vashiv Digital App'}</p>
            <p className="mt-1.5 text-xs text-[#A7B3C5]">Interface concept preview</p>
          </div>
        );
    }
  };

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div
        className={`relative rounded-[2.25rem] bg-[#0B1624] p-2.5 ring-1 ring-white/15 shadow-2xl shadow-black/50 ${
          compact ? 'w-[228px] h-[440px]' : 'w-[264px] h-[512px]'
        }`}
      >
        {/* Subtle Android speaker/camera punch hole */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 h-2.5 w-2.5 rounded-full bg-[#040B14] ring-1 ring-white/10" />
        <div className="h-full w-full overflow-hidden rounded-[1.75rem] border border-white/[0.06]">
          {/* Android status bar */}
          <div className="flex items-center justify-between bg-[#05101D] px-4 pt-2 pb-1.5 text-[9.5px] font-mono text-[#A7B3C5]">
            <span>9:41</span>
            <span className="tracking-tight">5G · 100%</span>
          </div>
          <div className="h-[calc(100%-26px)]">{renderScreen()}</div>
        </div>
      </div>
      <span className="mt-2.5 text-[11px] text-[#A7B3C5]/80">Interface concept preview</span>
    </div>
  );
};
