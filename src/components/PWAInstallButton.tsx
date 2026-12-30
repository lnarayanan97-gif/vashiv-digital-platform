import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ className = '' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-white/[0.09] whitespace-nowrap shrink-0 cursor-pointer ${className}`}
      >
        <Download className="h-3.5 w-3.5 text-emerald-400" />
        Install Web App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-white/[0.09] whitespace-nowrap shrink-0 cursor-pointer ${className}`}
        >
          <Share className="h-3.5 w-3.5 text-emerald-400" />
          Install on iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl bg-[#0D1B2A] p-6 ring-1 ring-white/10 shadow-2xl">
              <div className="flex items-start justify-between gap-4">
                <h3 className="font-display text-lg font-bold text-white">Install Vashiv Digital</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close installation instructions"
                  className="rounded-lg p-1 text-[#A7B3C5] hover:bg-white/[0.06] hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm text-[#A7B3C5] leading-relaxed">
                <li>1. Tap the <span className="font-semibold text-white">Share</span> button in Safari.</li>
                <li>2. Scroll down and select <span className="font-semibold text-white">Add to Home Screen</span>.</li>
                <li>3. Confirm <span className="font-semibold text-white">Add</span> to install Vashiv Digital.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-[#05101D] transition-colors hover:bg-emerald-400 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
