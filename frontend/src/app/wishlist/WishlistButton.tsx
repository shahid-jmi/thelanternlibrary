import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Heart } from 'lucide-react';
import { cn } from '@/app/lib/cn';
import { firstTimeThisSession, toast } from '@/app/lib/toast';
import {
  useWishlist,
  type WishlistItem,
  type WishlistableItem,
} from '@/app/wishlist/WishlistContext';

/** Remove an item from the wishlist and offer to put it back where it was. */
export function removeFromWishlistWithUndo(
  wishlist: Pick<ReturnType<typeof useWishlist>, 'remove' | 'restore'>,
  item: WishlistItem,
  t: TFunction
) {
  wishlist.remove(item.itemType, item.itemId);
  toast(t('toast.removedFromWishlist'), {
    description: item.title,
    action: { label: t('toast.undo'), onClick: () => wishlist.restore(item) },
  });
}

/**
 * The heart toggle. "overlay" sits in the corner of a card's cover; "inline"
 * is the larger square button next to Add to Cart on a detail page.
 */
export default function WishlistButton({
  item,
  variant = 'overlay',
  className,
}: {
  item: WishlistableItem;
  variant?: 'overlay' | 'inline';
  className?: string;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const wishlist = useWishlist();
  const saved = wishlist.has(item.itemType, item.itemId);

  const toggle = () => {
    if (saved) {
      const current = wishlist.items.find(
        (other) => other.itemType === item.itemType && other.itemId === item.itemId
      );
      if (current) removeFromWishlistWithUndo(wishlist, current, t);
      return;
    }
    wishlist.add(item);
    // First save of the session only: it points to the wishlist page; after
    // that the filled heart is enough.
    if (!firstTimeThisSession('added-to-wishlist')) return;
    toast.success(t('toast.addedToWishlist'), {
      description: item.title,
      action: { label: t('wishlist.view'), onClick: () => void navigate('/wishlist') },
    });
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={saved}
      aria-label={t(saved ? 'wishlist.removeItem' : 'wishlist.addItem', { title: item.title })}
      title={t(saved ? 'wishlist.removeShort' : 'wishlist.addShort')}
      className={cn(
        'inline-flex shrink-0 items-center justify-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/60',
        variant === 'overlay'
          ? // Looks 40px; an invisible 2px edge (::before) makes the tap area
            // 44px. Sits above the card's stretched link.
            "absolute end-1.5 top-1.5 z-10 h-9 w-9 before:absolute before:-inset-[2px] before:content-[''] rounded-full bg-background/85 shadow-sm backdrop-blur-sm hover:scale-110 motion-safe:active:scale-90 sm:end-2 sm:top-2"
          : 'press h-12 w-12 rounded-sm border border-border hover:border-ember hover:bg-ember/10',
        saved ? 'text-ember' : 'text-foreground/70 hover:text-ember',
        className
      )}
    >
      <Heart
        // Keyed so the pop animation replays each time it is filled.
        key={saved ? 'on' : 'off'}
        className={cn(
          variant === 'overlay' ? 'h-[18px] w-[18px]' : 'h-5 w-5',
          saved && 'fill-current cart-bump'
        )}
      />
    </button>
  );
}
