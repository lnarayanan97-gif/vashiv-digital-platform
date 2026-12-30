import React from 'react';

interface BrandMarkProps {
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ className = 'h-7 w-7' }) => (
  <svg
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="40" height="40" rx="10" fill="#0D1B2A" stroke="rgba(16,185,129,0.28)" strokeWidth="1.2" />
    <path d="M10.5 11.5L18.2 28.5H21.8L29.5 11.5H25.2L20 23.6L14.8 11.5H10.5Z" fill="#FFFFFF" />
    <path d="M20 23.6L25.2 11.5H29.5L21.8 28.5H20V23.6Z" fill="#10B981" />
    <rect x="16.5" y="30.5" width="7" height="1.8" rx="0.9" fill="#34D399" />
  </svg>
);
