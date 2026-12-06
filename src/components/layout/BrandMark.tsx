import { useId } from 'react';

/**
 * Campus Presence app icon: a glass squircle in lagoon teal holding a white location pin
 * whose centre is a copper "presence" dot, with a soft pulse arc underneath.
 * `light` adds a faint ring so the icon still reads on dark surfaces.
 */
export function BrandMark({ size = 36, light = false, className }: { size?: number; light?: boolean; className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`bg${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2DD4BF" />
          <stop offset="0.45" stopColor="#0F766E" />
          <stop offset="1" stopColor="#0B3B3A" />
        </linearGradient>
        <linearGradient id={`sh${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="17" fill={`url(#bg${id})`} />
      <rect x="2" y="2" width="60" height="60" rx="17" fill={`url(#sh${id})`} />
      <rect x="2.5" y="2.5" width="59" height="59" rx="16.5" fill="none" stroke="#fff" strokeOpacity={light ? 0.45 : 0.28} />
      <path d="M32 12.5c-7.9 0-14.3 6.2-14.3 14 0 9.8 11.4 20.4 13.3 22.1a1.5 1.5 0 0 0 2 0c1.9-1.7 13.3-12.3 13.3-22.1 0-7.8-6.4-14-14.3-14Z" fill="#fff" />
      <circle cx="32" cy="26.6" r="5.4" fill="#E8894A" />
      <circle cx="32" cy="26.6" r="8.2" fill="none" stroke="#E8894A" strokeOpacity="0.35" strokeWidth="1.4" />
      <path d="M21.5 53.2c6.6 2.6 14.4 2.6 21 0" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
