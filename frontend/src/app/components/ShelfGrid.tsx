import type { ReactNode } from 'react';

/**
 * The card grid of the shop lists (/catalog, /keepsakes, /category/:slug):
 * two across on phones, three on tablets, four at most, so the books and
 * keepsakes shelves read as twins.
 */
export default function ShelfGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-4 lg:gap-x-8">
      {children}
    </div>
  );
}
