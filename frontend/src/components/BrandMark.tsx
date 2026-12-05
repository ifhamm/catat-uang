import React from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * Pocket-ledger mark with a clay bookmark ribbon and three ledger-voice strokes.
 * Designed to stay crisp from 16px favicons up to 512px PWA splash screens.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ size = 36, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`.trim()}
    >
      <rect width="64" height="64" rx="16" fill="#5e7c58" />
      <path
        d="M16 14C16 12.8954 16.8954 12 18 12H38L48 22V50C48 51.1046 47.1046 52 46 52H18C16.8954 52 16 51.1046 16 50V14Z"
        fill="#f5f1e9"
      />
      <path d="M38 12V20C38 21.1046 38.8954 22 40 22H48L38 12Z" fill="#dfd7c6" />
      <path d="M22 12H28V20.5L25 18.2L22 20.5V12Z" fill="#b95a3c" />
      <rect x="22" y="28" width="12" height="3" rx="1.5" fill="#2b2721" />
      <rect x="22" y="35" width="20" height="3" rx="1.5" fill="#5e7c58" />
      <rect x="22" y="42" width="15" height="3" rx="1.5" fill="#2b2721" fillOpacity="0.55" />
    </svg>
  );
};
