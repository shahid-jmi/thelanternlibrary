import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { getItems } from '@/app/api/books';
import { readRecentlyViewed, recordView, type ViewedRef } from '@/app/lib/recentlyViewed';
import { CATALOG_STALE_TIME } from '@/app/queries/staleTimes';
import RelatedShelf from '@/app/components/RelatedShelf';
import BookCard from '@/app/components/BookCard';
import ProductCard from '@/app/components/ProductCard';

const SHOWN = 4;

/**
 * "Recently viewed" under a book or product page: records this item, then
 * shows the others this browser looked at, with today's price and stock.
 * Hidden until there's something to show.
 */
export default function RecentlyViewedShelf({ current }: { current: ViewedRef }) {
  const { t, i18n } = useTranslation();
  // What was viewed before arriving here, read once per item.
  const [earlier, setEarlier] = useState<ViewedRef[]>([]);

  useEffect(() => {
    setEarlier(
      readRecentlyViewed().filter(
        (ref) => !(ref.itemType === current.itemType && ref.id === current.id)
      )
    );
    recordView(current);
  }, [current.itemType, current.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // A few extra, in case some are gone.
  const wanted = earlier.slice(0, SHOWN + 2);
  const itemsQuery = useQuery({
    queryKey: ['catalog', 'items', wanted, i18n.language],
    queryFn: () => getItems(wanted, i18n.language),
    enabled: wanted.length > 0,
    staleTime: CATALOG_STALE_TIME,
  });
  const items = (itemsQuery.data ?? []).slice(0, SHOWN);

  return (
    <RelatedShelf count={items.length} title={t('recentlyViewed.title')} id="recently-viewed">
      {items.map((entry) =>
        entry.itemType === 'book' ? (
          <BookCard key={`book-${entry.item._id}`} book={entry.item} compact />
        ) : (
          <ProductCard key={`product-${entry.item._id}`} product={entry.item} compact />
        )
      )}
    </RelatedShelf>
  );
}
