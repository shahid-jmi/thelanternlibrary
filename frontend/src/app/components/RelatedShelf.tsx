import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Divider from '@/app/components/Divider';

/**
 * "You may also like" under a book or product. Hidden until there's
 * something to show, and while it loads, so the page never jumps for nothing.
 */
export default function RelatedShelf({ count, children }: { count: number; children: ReactNode }) {
  const { t } = useTranslation();
  if (count === 0) return null;
  return (
    <section aria-labelledby="related-heading" className="mt-10">
      <Divider />
      <h2 id="related-heading" className="mb-6 text-2xl tracking-tight sm:text-3xl">
        {t('related.title')}
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
        {children}
      </div>
    </section>
  );
}
