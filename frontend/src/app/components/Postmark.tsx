import { useId } from 'react';

/**
 * A round postmark: the reader's town set along the top of a double ring
 * (so longer names fit instead of being cut off), a small star in the middle,
 * tilted like a real stamp. Used on the reader notes and the homepage letter.
 */
export default function Postmark({
  place,
  className = 'h-16 w-16 text-ember/60',
}: {
  place: string;
  /** Size and ink colour. */
  className?: string;
}) {
  const arcId = useId();
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={`shrink-0 rotate-[-12deg] ${className}`}>
      <defs>
        <path id={arcId} d="M 12,32 A 20,20 0 1 1 52,32" />
      </defs>
      <circle
        cx="32"
        cy="32"
        r="30"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.6"
        strokeWidth="2"
      />
      <circle
        cx="32"
        cy="32"
        r="25"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.5"
        strokeWidth="1"
      />
      <text
        fill="currentColor"
        fontSize={place.length > 10 ? 6 : 7}
        letterSpacing="1"
        style={{ textTransform: 'uppercase' }}
      >
        <textPath href={`#${arcId}`} startOffset="50%" textAnchor="middle">
          {place}
        </textPath>
      </text>
      <path
        d="M32 33.5l1.5 3.2 3.4.4-2.5 2.3.7 3.4-3.1-1.7-3.1 1.7.7-3.4-2.5-2.3 3.4-.4z"
        fill="currentColor"
        fillOpacity="0.7"
      />
    </svg>
  );
}
