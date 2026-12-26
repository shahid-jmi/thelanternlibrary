import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/app/lib/cn';

/**
 * A card-list panel with nothing in it yet: a dashed box, an icon, one line
 * and, where there is one, the next step (usually the panel's own Add link).
 */
export default function EmptyPanel({
  icon: Icon,
  children,
  className,
  action,
}: {
  icon: LucideIcon;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 rounded-sm border border-dashed border-border px-6 py-14 text-center',
        className
      )}
    >
      <Icon className="h-8 w-8 text-accent" strokeWidth={1.25} />
      <p className="max-w-sm text-sm italic opacity-70">{children}</p>
      {action}
    </div>
  );
}
