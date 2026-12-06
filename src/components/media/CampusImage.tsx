import { useState, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';

/**
 * Responsive campus photography. Serves AVIF first, then WebP, at the closest size from a
 * fixed set (never asks the browser to stretch a small file), shows a blurred placeholder
 * while loading and fades the real photo in.
 */
const SOURCES = {
  aerial: { widths: [640, 960, 1216], ratio: 1216 / 872, alt: 'Aerial view of the Aditya University campus',
    lqip: 'data:image/webp;base64,UklGRnAAAABXRUJQVlA4IGQAAAAQBACdASoYABEAPtFYpEuoJSOhsAgBABoJQBTihDszL3fmZft70h9z9AD+518GUOzJ1oRP0ioFeROc3xpP8mXNawh3g6gnOcD7O8jQsRmZTvO+GJVJBY3whalIzeGQD1sjQAAA' },
  gate: { widths: [480, 725, 1088], ratio: 725 / 520, alt: 'Aditya University main gate',
    lqip: 'data:image/webp;base64,UklGRm4AAABXRUJQVlA4IGIAAABwBACdASoYABEAPtFWo0uoJKMlMAgBABoJQBdgA9ZMCK/+96Tv1n+1ZsFMvAD+7QjEifdj7/WMqtBIe3zYMqA8bamwt2RMjUXcr6k8mpD6hurlMWjU4w/qJndP06r7GgAAAA==' },
} as const;

export type CampusPhoto = keyof typeof SOURCES;

export function CampusImage({ photo, sizes, className, imgClassName, priority = false, alt, style }: {
  photo: CampusPhoto; sizes: string; className?: string; imgClassName?: string; priority?: boolean; alt?: string; style?: CSSProperties;
}) {
  const src = SOURCES[photo];
  const [loaded, setLoaded] = useState(false);
  const set = (ext: string) => src.widths.map((w) => `/images/${photo}-${w}.${ext} ${w}w`).join(', ');
  const largest = src.widths[src.widths.length - 1];
  return (
    <picture className={cn('block overflow-hidden bg-subtle bg-cover bg-center', className)} style={{ backgroundImage: `url(${src.lqip})`, ...style }}>
      <source type="image/avif" srcSet={set('avif')} sizes={sizes} />
      <source type="image/webp" srcSet={set('webp')} sizes={sizes} />
      <img src={`/images/${photo}-${largest}.webp`} alt={alt ?? src.alt} width={largest} height={Math.round(largest / src.ratio)}
        loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} decoding="async" onLoad={() => setLoaded(true)}
        ref={(el) => { if (el?.complete && el.naturalWidth) setLoaded(true); }}
        className={cn('h-full w-full object-cover transition-[opacity,filter] duration-700 ease-[var(--ease-apple)]', loaded ? 'opacity-100 blur-0' : 'opacity-0 blur-md', imgClassName)} />
    </picture>
  );
}
