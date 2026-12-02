import type { LucideIcon } from 'lucide-react';
import { cn } from '@/app/lib/cn';

/** Small cover beside a name in admin tables, with an icon when there's no image. */
export default function ItemThumb({
  src,
  icon: Icon,
  className = 'h-12 w-9',
}: {
  src?: string | null;
  icon: LucideIcon;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-sm border border-border/70 bg-background',
        className
      )}
    >
      {src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
      ) : (
        <Icon className="h-4 w-4 opacity-40" aria-hidden="true" />
      )}
    </div>
  );
}
