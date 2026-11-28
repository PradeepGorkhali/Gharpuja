import React, { useEffect, useState } from 'react';

function isSafeImageSrc(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(trimmed)) return true;
  return false;
}

export function MalePanditSvgIcon({ className = 'w-full h-full' }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Warm sacred saffron-marigold halo */}
      <circle cx="32" cy="32" r="32" fill="#FDE68A" />
      <circle cx="32" cy="32" r="29" fill="#FFF8EB" stroke="#B45309" strokeWidth="1.5" />

      {/* Maroon / crimson Vedic kurta & saffron uttariya (sacred shawl) */}
      <path
        d="M11 60C13.5 47.5 21.8 43 32 43C42.2 43 50.5 47.5 53 60H11Z"
        fill="#991B1B"
      />
      <path
        d="M21 44.8C24.2 51.2 27.8 55.8 32 59.5C36.2 55.8 39.8 51.2 43 44.8C40.5 43.8 38.2 43.3 36 43.1L32 51.5L28 43.1C25.8 43.3 23.5 43.8 21 44.8Z"
        fill="#F59E0B"
      />

      {/* Neck */}
      <rect x="27.5" y="36" width="9" height="8" rx="3.5" fill="#F5C49E" />

      {/* Traditional hair / Acharya shikha */}
      <circle cx="32" cy="12" r="4.2" fill="#292524" />
      <path
        d="M19 26C19 17.8 24.8 12.5 32 12.5C39.2 12.5 45 17.8 45 26V29H19V26Z"
        fill="#292524"
      />

      {/* Ears */}
      <circle cx="19.5" cy="27.5" r="3" fill="#EBB48A" />
      <circle cx="44.5" cy="27.5" r="3" fill="#EBB48A" />

      {/* Face */}
      <ellipse cx="32" cy="27.5" rx="12" ry="13.2" fill="#F7C9A5" />

      {/* Sacred Tripundra & red Chandan Tilak */}
      <path
        d="M28.5 19.6H35.5M29 21.4H35"
        stroke="#FFFDF7"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <ellipse cx="32" cy="21" rx="1.4" ry="2.2" fill="#B91C1C" />

      {/* Eyes & serene smile */}
      <circle cx="27.2" cy="27.2" r="1.4" fill="#1C1917" />
      <circle cx="36.8" cy="27.2" r="1.4" fill="#1C1917" />
      <path
        d="M25 24.4C26.3 23.6 28.2 23.6 29.4 24.3M34.6 24.3C35.8 23.6 37.7 23.6 39 24.4"
        stroke="#292524"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      {/* Traditional moustache & calm smile */}
      <path
        d="M27.8 32.5C29.4 31.3 30.8 31.5 32 32.2C33.2 31.5 34.6 31.3 36.2 32.5"
        stroke="#292524"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M29.2 34.8C30.8 36 33.2 36 34.8 34.8"
        stroke="#7C2D12"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PanditAvatar({
  pandit,
  src,
  name,
  sizeClass = 'w-10 h-10',
  className = '',
}) {
  const resolvedSrc = pandit?.photoURL ?? src ?? '';
  const resolvedName = pandit?.fullName ?? name ?? 'Pandit/Purohit';
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedSrc]);

  const showPhoto = !imgFailed && isSafeImageSrc(resolvedSrc);

  return (
    <span
      className={`relative inline-flex items-center justify-center rounded-full overflow-hidden shrink-0 bg-amber-100 ${sizeClass} ${className}`}
    >
      {showPhoto ? (
        <img
          src={resolvedSrc}
          alt={resolvedName}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <MalePanditSvgIcon className="w-full h-full" />
      )}
    </span>
  );
}
