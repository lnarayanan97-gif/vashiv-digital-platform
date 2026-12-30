import React, { useState } from 'react';
import { Smartphone } from 'lucide-react';
import { isSafeHref } from '../lib/safeUrl.ts';

interface AppIconProps {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AppIconProps['size']>, string> = {
  sm: 'h-11 w-11 rounded-xl',
  md: 'h-14 w-14 rounded-2xl',
  lg: 'h-16 w-16 rounded-2xl',
  xl: 'h-24 w-24 rounded-3xl',
};

export const AppIcon: React.FC<AppIconProps> = ({ src, name, size = 'md', className = '' }) => {
  const [failed, setFailed] = useState(false);
  const usableSrc = src && isSafeHref(src) && !failed;
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] || '')
    .join('')
    .toUpperCase();

  if (usableSrc) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} shrink-0 overflow-hidden bg-[#0D1B2A] ring-1 ring-white/10 ${className}`}
      >
        <img
          src={src}
          alt={`${name} application icon`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} shrink-0 flex flex-col items-center justify-center bg-gradient-to-br from-[#0F2A3A] to-[#081A2C] text-emerald-300 ring-1 ring-emerald-500/20 ${className}`}
      aria-label={`${name} icon`}
    >
      {initials ? (
        <span className="font-display font-bold text-sm tracking-tight">{initials}</span>
      ) : (
        <Smartphone className="h-5 w-5" />
      )}
    </div>
  );
};
