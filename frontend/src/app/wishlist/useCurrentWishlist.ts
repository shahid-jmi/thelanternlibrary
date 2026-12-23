import { useTranslation } from 'react-i18next';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getItems, type LookedUpItem } from '@/app/api/books';
import { CATALOG_STALE_TIME } from '@/app/queries/staleTimes';
import type { WishlistItem } from '@/app/wishlist/WishlistContext';

/** The server's lookup takes at most this many items per request. */
const LOOKUP_BATCH = 12;

/** A saved item as the wishlist page shows it: today's details, plus any sale price. */
export type CurrentWishlistItem = WishlistItem & { compareAtPrice: number | null };

const keyOf = (itemType: string, id: string) => `${itemType}:${id}`;

function withCurrent(saved: WishlistItem, found: LookedUpItem | undefined): CurrentWishlistItem {
  // Looked up, but gone (deleted, or its category switched off): not buyable.
  if (!found) return { ...saved, isAvailable: false, compareAtPrice: null };
  if (found.itemType === 'book') {
    const book = found.item;
    return {
      ...saved,
      title: book.title,
      subtitle: book.author,
      price: book.price,
      compareAtPrice: book.compareAtPrice,
      coverImageUrl: book.coverImage?.thumbUrl ?? saved.coverImageUrl,
      isAvailable: book.isAvailable,
      stockStatus: book.stockStatus,
    };
  }
  const product = found.item;
  return {
    ...saved,
    title: product.name,
    subtitle: product.category.name,
    price: product.price,
    compareAtPrice: product.compareAtPrice,
    coverImageUrl: product.coverImage?.thumbUrl ?? saved.coverImageUrl,
    isAvailable: product.isAvailable,
    stockStatus: product.stockStatus,
    needsPersonalization: product.personalization !== null,
  };
}

/**
 * The wishlist with today's prices, stock and sale prices. Saved items keep
 * a snapshot from when they were added; a guest's is never refreshed by the
 * server, so the page asks for current details itself. Until they arrive (or
 * if the lookup fails) the saved snapshot shows.
 */
export function useCurrentWishlist(items: WishlistItem[]): CurrentWishlistItem[] {
  const { i18n } = useTranslation();
  const refs = items.map((item) => ({ itemType: item.itemType, id: item.itemId }));
  const query = useQuery({
    queryKey: ['catalog', 'wishlist', refs, i18n.language],
    queryFn: async () => {
      const batches: (typeof refs)[] = [];
      for (let start = 0; start < refs.length; start += LOOKUP_BATCH) {
        batches.push(refs.slice(start, start + LOOKUP_BATCH));
      }
      const results = await Promise.all(batches.map((batch) => getItems(batch, i18n.language)));
      return new Map(results.flat().map((entry) => [keyOf(entry.itemType, entry.item._id), entry]));
    },
    enabled: refs.length > 0,
    staleTime: CATALOG_STALE_TIME,
    placeholderData: keepPreviousData,
  });

  const current = query.data;
  if (!current || query.isPlaceholderData) {
    return items.map((item) => ({ ...item, compareAtPrice: null }));
  }
  return items.map((item) => withCurrent(item, current.get(keyOf(item.itemType, item.itemId))));
}
