import { useId } from 'react';

// Scalloped arch in 0..1 units, so it stretches to whatever box it clips.
const ARCH =
  'M0,1V.3C0,.235 .04,.205 .1,.195C.095,.14 .165,.105 .235,.112C.255,.065 .34,.045 .41,.05' +
  'C.455,.045 .487,.025 .5,0C.513,.025 .545,.045 .59,.05C.66,.045 .745,.065 .765,.112' +
  'C.835,.105 .905,.14 .9,.195C.96,.205 1,.235 1,.3V1Z';

/** A photo seen through a scalloped Kashmiri window arch, with a gold-lined mount. */
export default function ArchedPhoto({
  src,
  alt,
  objectPosition,
  priority = false,
}: {
  src: string;
  alt: string;
  objectPosition?: string;
  /** The first thing on the page: ask the browser to fetch it before anything else. */
  priority?: boolean;
}) {
  const clipId = useId();
  const clipPath = `url(#${clipId})`;
  return (
    <div className="relative aspect-[20/29] w-full drop-shadow-[0_18px_24px_var(--vignette)]">
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <clipPath id={clipId} clipPathUnits="objectBoundingBox">
          <path d={ARCH} />
        </clipPath>
      </svg>
      {/* Gold line, mount, inner gold line, then the photo. The mount is opaque
          in both themes: dark mode's --card would let the gold show through. */}
      <div className="absolute inset-0 bg-gold" style={{ clipPath }} />
      <div className="absolute inset-[2px] bg-[#fbf5e9] dark:bg-[#3a2c1e]" style={{ clipPath }} />
      <div className="absolute inset-[13px] bg-gold" style={{ clipPath }} />
      <div className="absolute inset-[14px]" style={{ clipPath }}>
        <img
          src={src}
          alt={alt}
          decoding="async"
          // Lowercase: this React version passes it to the DOM as written.
          {...(priority ? { fetchpriority: 'high' } : {})}
          className="h-full w-full object-cover"
          style={objectPosition ? { objectPosition } : undefined}
        />
      </div>
    </div>
  );
}
