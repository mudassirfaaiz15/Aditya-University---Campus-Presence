/** Campus Presence mark: a location pin over a graduation cap. `light` swaps the charcoal cap to white for dark backgrounds. */
export function BrandMark({ size = 36, light = false, className }: { size?: number; light?: boolean; className?: string }) {
  const cap = light ? '#ffffff' : '#363a40';
  return (
    <svg viewBox="-3 1 106 101" width={size} height={size} fill="none" aria-hidden="true" className={className}>
      <g stroke={cap} strokeWidth="5" strokeLinejoin="miter">
        <path d="M38 49 L4 63.5 L50 82 L96 63.5 L69 52" />
        <path d="M24 70 V96 H76 V70" />
        <path d="M37 77 L28 93 M63 77 L72 93" />
      </g>
      <g fill={light ? '#3fc1b8' : '#0F766E'}>
        <rect x="84.5" y="66" width="3.6" height="17" />
        <circle cx="86.3" cy="85" r="3.4" />
        <path d="M84.6 87 H88 L90 98 H82.6 Z" />
      </g>
      <path d="M50 4.5 C37 4.5 27 14.5 27 27 C27 40 41 55 50 66 C59 55 73 40 73 27 C73 14.5 63 4.5 50 4.5 Z" stroke="#E8894A" strokeWidth="5.2" strokeLinejoin="round" />
      <circle cx="50" cy="27" r="8" fill="#E8894A" />
    </svg>
  );
}
