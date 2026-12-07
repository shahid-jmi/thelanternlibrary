import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Divider from '@/app/components/Divider';

/**
 * "You may also like" under a book or product. Hidden until there's
 * something to show, and while it loads, so the page never jumps for nothing.
 */
export default function RelatedShelf({
  count,
  children,
  title,
  id = 'related',
}: {
  count: number;
  children: ReactNode;
  /** Defaults to "You may also like". */
  title?: string;
  /** Makes the heading id unique when two shelves share a page. */
  id?: string;
}) {
  const { t } = useTranslation();
  if (count === 0) return null;
  return (
    <section aria-labelledby={`${id}-heading`} className="mt-10">
      <Divider />
      <h2 id={`${id}-heading`} className="mb-6 text-2xl tracking-tight sm:text-3xl">
        {title ?? t('related.title')}
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
        {children}
      </div>
    </section>
  );
}
