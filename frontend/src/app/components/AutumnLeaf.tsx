import { useId } from 'react';
import {
  CHINAR_MAIN_VEINS,
  CHINAR_OUTLINE,
  CHINAR_SIDE_VEINS,
  CHINAR_STALK,
} from '@/app/lib/chinar';
import { cn } from '@/app/lib/cn';

/**
 * A real, coloured Chinar leaf lying still: the same shape and autumn colours
 * as the ones falling on the homepage (paintLeaf in lib/leafRenderer).
 * ChinarLeaf is the line-drawn watermark version.
 */
export default function AutumnLeaf({
  tint = 0,
  className,
}: {
  /** 0 is rust, 1 is gold, as on the falling leaves. */
  tint?: number;
  className?: string;
}) {
  const id = useId();
  return (
    <svg
      viewBox="-1.1 -1.2 2.2 2.2"
      fill="none"
      strokeLinecap="round"
      aria-hidden="true"
      className={cn('pointer-events-none shrink-0', className)}
    >
      <radialGradient
        id={`${id}-autumn`}
        gradientUnits="userSpaceOnUse"
        cx="0"
        cy="0.2"
        r="1.15"
        fx="0"
        fy="0.42"
      >
        <stop offset="0" stopColor="#d99a35" />
        <stop offset="0.4" stopColor="#c4602a" />
        <stop offset="0.75" stopColor="#9c3420" />
        <stop offset="1" stopColor="#6e1f16" />
      </radialGradient>
      <clipPath id={`${id}-blade`}>
        <path d={CHINAR_OUTLINE} />
      </clipPath>
      <path d={CHINAR_STALK} stroke="#8a4a20" strokeWidth="0.04" />
      <path d={CHINAR_OUTLINE} fill={`url(#${id}-autumn)`} />
      {tint > 0 && <path d={CHINAR_OUTLINE} fill="#cc872b" opacity={tint} />}
      <g clipPath={`url(#${id}-blade)`}>
        <path d={CHINAR_SIDE_VEINS} stroke="#f5c878" strokeOpacity="0.5" strokeWidth="0.008" />
        <path d={CHINAR_MAIN_VEINS} stroke="#f8d082" strokeOpacity="0.85" strokeWidth="0.018" />
      </g>
    </svg>
  );
}
