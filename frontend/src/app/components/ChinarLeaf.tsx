import { useId } from 'react';
import {
  CHINAR_MAIN_VEINS,
  CHINAR_OUTLINE,
  CHINAR_SIDE_VEINS,
  CHINAR_STALK,
} from '@/app/lib/chinar';

/** Line-drawn Chinar leaf in the current text colour, for watermarks and ornaments. */
export default function ChinarLeaf({ className = '' }: { className?: string }) {
  const clipId = useId();
  return (
    <svg
      viewBox="-1.1 -1.2 2.2 2.2"
      fill="none"
      stroke="currentColor"
      strokeWidth="0.006"
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      <clipPath id={clipId}>
        <path d={CHINAR_OUTLINE} />
      </clipPath>
      <path d={CHINAR_OUTLINE} />
      <path d={CHINAR_MAIN_VEINS + CHINAR_STALK} />
      <path d={CHINAR_SIDE_VEINS} strokeWidth="0.003" clipPath={`url(#${clipId})`} />
    </svg>
  );
}
