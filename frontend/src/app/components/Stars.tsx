import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Star } from 'lucide-react';
import { cn } from '@/app/lib/cn';

const STARS = [1, 2, 3, 4, 5] as const;

/** Five stars filled to the rating (rounded to the nearest whole star). */
export default function Stars({
  rating,
  className,
  starClassName = 'h-4 w-4',
}: {
  rating: number;
  className?: string;
  starClassName?: string;
}) {
  const { t } = useTranslation();
  const filled = Math.round(rating);
  return (
    <span
      role="img"
      aria-label={t('reviews.starsLabel', { rating })}
      className={cn('inline-flex items-center gap-0.5 text-star', className)}
    >
      {STARS.map((star) => (
        <Star
          key={star}
          aria-hidden="true"
          // Empty stars are full-colour outlines (not faded), so they stay
          // visible: filled versus outlined is what tells the rating.
          className={cn(starClassName, star <= filled && 'fill-current')}
          strokeWidth={1.5}
        />
      ))}
    </span>
  );
}

/** "★★★★☆ 4.2 (12)" — shown near a title; nothing until there are reviews. */
export function RatingSummary({
  average,
  count,
  className,
  href,
}: {
  average: number;
  count: number;
  className?: string;
  /** Jump link to the reviews section. */
  href?: string;
}) {
  const { t } = useTranslation();
  if (count === 0) return null;
  const content = (
    <>
      <Stars rating={average} />
      <span className="text-sm opacity-75">
        {average.toFixed(1)} · {t('reviews.count', { count })}
      </span>
    </>
  );
  const classes = cn('inline-flex items-center gap-2', className);
  return href ? (
    <a href={href} className={cn(classes, 'transition hover:opacity-80')}>
      {content}
    </a>
  ) : (
    <span className={classes}>{content}</span>
  );
}

/** Tap-to-rate stars for the review form (radio buttons underneath). */
export function StarInput({
  value,
  onChange,
  name,
}: {
  value: number;
  onChange: (value: number) => void;
  name: string;
}) {
  const { t } = useTranslation();
  const [hovered, setHovered] = useState(0);
  const shown = hovered || value;
  return (
    <fieldset className="flex items-center" onMouseLeave={() => setHovered(0)}>
      <legend className="sr-only">{t('reviews.yourRating')}</legend>
      {STARS.map((star) => (
        // 44px tap areas (the stars themselves stay their size), touching so
        // the row stays as compact as before.
        <label
          key={star}
          className="flex size-[44px] cursor-pointer items-center justify-center"
          onMouseEnter={() => setHovered(star)}
        >
          <input
            type="radio"
            name={name}
            value={star}
            checked={value === star}
            onChange={() => onChange(star)}
            className="peer sr-only"
          />
          <Star
            aria-hidden="true"
            className={cn(
              'h-7 w-7 text-star transition peer-focus-visible:rounded-sm peer-focus-visible:ring-2 peer-focus-visible:ring-ember/50',
              star <= shown && 'fill-current'
            )}
            strokeWidth={1.5}
          />
          <span className="sr-only">{t('reviews.starOption', { count: star })}</span>
        </label>
      ))}
    </fieldset>
  );
}
