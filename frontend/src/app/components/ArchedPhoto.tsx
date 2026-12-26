import { useId } from 'react';

// Scalloped arch in 0..1 units, so it stretches to whatever box it clips.
const ARCH =
  'M0,1V.3C0,.235 .04,.205 .1,.195C.095,.14 .165,.105 .235,.112C.255,.065 .34,.045 .41,.05' +
  'C.455,.045 .487,.025 .5,0C.513,.025 .545,.045 .59,.05C.66,.045 .745,.065 .765,.112' +
  'C.835,.105 .905,.14 .9,.195C.96,.205 1,.235 1,.3V1Z';

/** A photo seen through a scalloped Kashmiri window arch, in a double gold frame. */
export default function ArchedPhoto({
  src,
  alt,
  objectPosition,
  priority = false,
  srcSet,
  sizes,
}: {
  src: string;
  /** Other sizes of the photo, and how wide the arch shows, for phones. */
  srcSet?: string;
  sizes?: string;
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
      {/* An outer gold line, a margin of the page's own paper showing
          through (the lines are drawn as outlines, not filled shapes, so
          nothing covers it), an inner gold line, then the photo. */}
      <ArchLine className="inset-px" width={2} />
      <ArchLine className="inset-[13.5px]" width={1} />
      <div className="absolute inset-[14px]" style={{ clipPath }}>
        <img
          src={src}
          srcSet={srcSet}
          sizes={srcSet ? sizes : undefined}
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

/**
 * The arch's outline in gold, stretched to its box. The stroke keeps its
 * width however the box stretches (non-scaling), and the box sits half a
 * stroke inside the frame so the line isn't clipped at the edges.
 */
function ArchLine({ className, width }: { className: string; width: number }) {
  return (
    <div className={`absolute ${className}`}>
      <svg
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="h-full w-full overflow-visible text-gold"
      >
        <path
          d={ARCH}
          fill="none"
          stroke="currentColor"
          strokeWidth={width}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
