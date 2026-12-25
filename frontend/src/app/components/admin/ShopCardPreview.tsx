import { useTranslation } from 'react-i18next';
import AutumnLeaf from '@/app/components/AutumnLeaf';
import PriceTag, { SaleBadge } from '@/app/components/PriceTag';
import type { ImageSlot } from '@/app/components/admin/MultiImageField';
import { cn } from '@/app/lib/cn';
import { isOnSale } from '@/app/lib/pricing';
import {
  CardFooter,
  MUTED_IMAGE,
  MUTED_TEXT,
  SoldOutStamp,
  UnavailableNote,
} from '@/app/components/ShopCard';
import { ShoppingBag } from 'lucide-react';

/**
 * The shop card for a book or product, filling in beside the form as the
 * admin types. Drawn like BookCard/ProductCard but with nothing to click.
 * Decorative: it only repeats the form, so screen readers skip it.
 */
export default function ShopCardPreview({
  title,
  subtitle,
  tags,
  price,
  compareAtPrice,
  cover,
  isAvailable,
  isFeatured,
  aspect,
}: {
  title: string;
  subtitle?: string;
  tags: string[];
  /** As typed; blank or unfinished shows a dash. */
  price: string;
  compareAtPrice: string;
  cover?: ImageSlot;
  isAvailable: boolean;
  isFeatured: boolean;
  aspect: string;
}) {
  const { t } = useTranslation();
  const amount = price.trim() ? Number(price) : NaN;
  const pricing = {
    price: amount,
    compareAtPrice: compareAtPrice.trim() ? Number(compareAtPrice) : null,
  };
  const hasPrice = Number.isFinite(amount);
  const src = cover && (cover.kind === 'new' ? cover.previewUrl : cover.image.thumbUrl);

  return (
    <aside aria-hidden="true" className="sticky top-28 hidden xl:block">
      <p className="mb-3 flex items-center gap-3 text-sm italic text-accent">
        {t('admin.form.preview.heading')}
        <span className="h-px flex-1 bg-gold/40" />
      </p>
      <div className="rounded-sm border border-border bg-card p-2.5 shadow-[0_2px_4px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_22px_40px_-18px_rgb(var(--shadow-ink)/calc(0.4*var(--shadow-k)))]">
        <div>
          <div className={cn('relative overflow-hidden rounded-[2px] bg-background', aspect)}>
            {src ? (
              <img
                src={src}
                alt=""
                className={cn('h-full w-full object-cover', !isAvailable && MUTED_IMAGE)}
              />
            ) : (
              <div className="flex h-full items-center justify-center bg-gold/10">
                <AutumnLeaf tint={0.15} className="leaf-shadow h-24 w-24 rotate-[14deg]" />
              </div>
            )}
            {hasPrice && isAvailable && isOnSale(pricing) && <SaleBadge />}
            {!isAvailable && <SoldOutStamp label={t('card.unavailable')} />}
          </div>
          <div className={cn('px-1 pt-3.5', !isAvailable && MUTED_TEXT)}>
            <div className="flex flex-wrap gap-1.5">
              {tags.filter(Boolean).map((tag, index) => (
                <span
                  key={tag}
                  className={cn(
                    'rounded-full px-2.5 py-0.5 text-[12px] uppercase tracking-[0.14em]',
                    index === 0 ? 'bg-ember text-ember-foreground' : 'bg-accent/15 text-accent'
                  )}
                >
                  {tag}
                </span>
              ))}
            </div>
            <p
              className={cn(
                'mt-2 line-clamp-2 text-lg leading-snug [overflow-wrap:anywhere]',
                !title.trim() && 'italic opacity-45'
              )}
            >
              {title.trim() || t('admin.form.preview.untitled')}
            </p>
            {subtitle !== undefined && (
              <p className="mt-1 truncate text-sm italic opacity-75">
                {subtitle.trim() || t('admin.form.preview.author')}
              </p>
            )}
            {/* The shop card's footer: price, then the action, under a hairline. */}
            <CardFooter
              price={hasPrice ? <PriceTag {...pricing} approx={false} /> : '₹ —'}
              action={
                isAvailable ? (
                  <span className="inline-flex h-9 items-center gap-2 text-sm">
                    <ShoppingBag className="h-4 w-4" />
                    {t('cart.add')}
                  </span>
                ) : (
                  <UnavailableNote>{t('book.unavailable')}</UnavailableNote>
                )
              }
            />
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <span
          className={cn(
            'rounded-full px-3 py-1',
            isAvailable ? 'bg-lake/12 text-lake' : 'bg-destructive/10 text-destructive'
          )}
        >
          {isAvailable ? t('admin.dashboard.available') : t('admin.dashboard.unavailable')}
        </span>
        {isFeatured && (
          <span className="rounded-full bg-gold/15 px-3 py-1 text-accent">
            {t('admin.dashboard.featured')}
          </span>
        )}
      </div>
      <p className="mt-3 text-xs leading-relaxed opacity-70">{t('admin.form.preview.note')}</p>
    </aside>
  );
}
