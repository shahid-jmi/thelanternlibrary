import { Search } from 'lucide-react';
import { cn } from '@/app/lib/cn';

/**
 * An admin list's search box, with the magnifier inside its start edge.
 * `className` places the wrapper (margins, max width); `wide` keeps it at
 * least 16rem from 640px up; `compact` is the 40px-tall version.
 */
export default function SearchField({
  value,
  onChange,
  placeholder,
  className,
  wide = false,
  compact = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
  wide?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50 rtl:left-auto rtl:right-3" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cn(
          compact ? 'h-10' : 'h-11',
          'w-full rounded-sm border border-border bg-input-background px-9 text-sm outline-none transition focus:border-ember focus:ring-2 focus:ring-ember/25 max-sm:text-[16px]',
          wide && 'sm:min-w-64'
        )}
      />
    </div>
  );
}
