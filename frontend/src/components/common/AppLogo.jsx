import React from 'react';

export default function AppLogo({ className = 'w-9 h-9', rounded = 'rounded-xl' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      className={`${className} ${rounded} shrink-0 select-none`}
      aria-label="Expiry Reminder logo"
      role="img"
    >
      <defs>
        <linearGradient id="option2Crescent" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#0EA5E9" />
          <stop offset="50%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="96" fill="#020B3B" />
      <path
        d="M 358 106 A 168 168 0 1 0 326 420 A 150 150 0 1 1 358 106 Z"
        fill="url(#option2Crescent)"
      />
      <rect x="130" y="148" width="234" height="202" rx="34" fill="#FFFFFF" />
      <rect x="180" y="114" width="32" height="54" rx="16" fill="#FFFFFF" stroke="#020B3B" strokeWidth="10" />
      <rect x="282" y="114" width="32" height="54" rx="16" fill="#FFFFFF" stroke="#020B3B" strokeWidth="10" />
      <rect x="160" y="190" width="34" height="30" rx="6" fill="#020B3B" />
      <rect x="214" y="190" width="34" height="30" rx="6" fill="#020B3B" />
      <rect x="268" y="190" width="34" height="30" rx="6" fill="#020B3B" />
      <rect x="160" y="236" width="34" height="30" rx="6" fill="#020B3B" />
      <rect x="214" y="236" width="34" height="30" rx="6" fill="#020B3B" />
      <rect x="160" y="282" width="34" height="30" rx="6" fill="#020B3B" />
      <rect x="214" y="282" width="34" height="30" rx="6" fill="#020B3B" />
      <circle cx="332" cy="316" r="78" fill="#FFFFFF" stroke="#020B3B" strokeWidth="14" />
      <rect x="328" y="252" width="8" height="16" rx="4" fill="#020B3B" />
      <rect x="328" y="364" width="8" height="16" rx="4" fill="#020B3B" />
      <rect x="268" y="312" width="16" height="8" rx="4" fill="#020B3B" />
      <rect x="380" y="312" width="16" height="8" rx="4" fill="#020B3B" />
      <path
        d="M 332 276 L 332 316 L 364 316"
        fill="none"
        stroke="#020B3B"
        strokeWidth="12"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
