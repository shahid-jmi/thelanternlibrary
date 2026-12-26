import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { cn } from '@/app/lib/cn';

export interface Crumb {
  label: string;
  /** Leave out for the page you're on (the last crumb). */
  to?: string;
}

/**
 * "Home / Keepsakes / Lamps / Brass lantern": where this page sits in the
 * shop. The links are quiet and the page you're on is at full strength, since
 * it's where you are. A long last crumb is cut short so the trail stays on
 * one or two lines on phones.
 */
export default function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('nav.breadcrumb')} className={cn('mb-5 text-sm md:mb-8', className)}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li
              key={`${index}-${item.label}`}
              className={cn('flex min-w-0 items-center gap-2', last && 'max-w-full')}
            >
              {index > 0 && (
                <span aria-hidden="true" className="opacity-40">
                  /
                </span>
              )}
              {item.to && !last ? (
                <Link
                  to={item.to}
                  className="tap-target min-w-6 justify-center opacity-75 transition hover:text-ember hover:opacity-100"
                >
                  {item.label}
                </Link>
              ) : (
                <span aria-current="page" className="truncate">
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
