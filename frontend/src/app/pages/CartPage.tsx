import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ShoppingBag, Trash2 } from 'lucide-react';
import { removeWithUndo } from '@/app/cart/removeWithUndo';
import { getErrorMessage } from '@/app/api/client';
import { usePublicSettings } from '@/app/queries/orders';
import { formatPrice } from '@/app/lib/format';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import { MAX_LINE_QUANTITY, useCart } from '@/app/cart/CartContext';
import OrderSummary from '@/app/cart/OrderSummary';
import { useCartQuote } from '@/app/cart/useCartQuote';
import {
  CartLineThumb,
  CheckoutButton,
  EmptyCartLinks,
  QuantityStepper,
} from '@/app/cart/CartLineParts';

export default function CartPage() {
  const { t } = useTranslation();
  const cart = useCart();
  const { quoteQuery, quote, quoteLine } = useCartQuote();
  const settingsQuery = usePublicSettings();

  if (cart.lines.length === 0) {
    return (
      <PageFrame compact>
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 text-center">
          <ShoppingBag className="h-10 w-10 opacity-50" strokeWidth={1.5} />
          <h1 className="text-3xl tracking-[0.05em]">{t('cart.emptyTitle')}</h1>
          <p className="opacity-70">{t('cart.emptyText')}</p>
          <EmptyCartLinks />
        </div>
      </PageFrame>
    );
  }

  return (
    <PageFrame>
      <h1 className="mb-8 text-4xl tracking-[0.05em]">{t('cart.title')}</h1>

      {quoteQuery.isError && (
        <StatusMessage tone="error">{getErrorMessage(quoteQuery.error)}</StatusMessage>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_340px] lg:items-start">
        <ul className="divide-y divide-border rounded-sm border border-border bg-card">
          {cart.lines.map((line) => {
            const priced = quoteLine(line.itemType, line.itemId);
            const maxQuantity = Math.min(MAX_LINE_QUANTITY, priced?.available ?? MAX_LINE_QUANTITY);
            const unitPrice = priced?.unitPrice ?? line.price;
            const title = priced?.title ?? line.title;
            const href = line.itemType === 'book' ? `/book/${line.itemId}` : null;

            return (
              <li key={`${line.itemType}-${line.itemId}`} className="flex gap-4 p-4">
                <CartLineThumb
                  line={line}
                  className="h-24 w-16 bg-background"
                  iconClassName="h-5 w-5"
                />

                <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    {href ? (
                      <Link to={href} className="leading-snug hover:text-ember">
                        {title}
                      </Link>
                    ) : (
                      <p className="leading-snug">{title}</p>
                    )}
                    {line.subtitle && (
                      <p className="truncate text-sm italic opacity-70">{line.subtitle}</p>
                    )}
                    <p className="mt-1 text-sm opacity-80">{formatPrice(unitPrice)}</p>
                    {priced?.problem && (
                      <p className="mt-1 text-sm text-destructive">{priced.problem}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-4 sm:flex-col sm:items-end">
                    <QuantityStepper line={line} max={maxQuantity} />
                    <p className="text-sm">{formatPrice(unitPrice * line.quantity)}</p>
                    <button
                      type="button"
                      onClick={() => removeWithUndo(cart, line, title, t)}
                      className="inline-flex items-center gap-1 text-xs text-destructive opacity-80 transition hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t('cart.remove')}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="space-y-4 lg:sticky lg:top-24">
          <OrderSummary
            quote={quote}
            loading={quoteQuery.isFetching}
            processingTime={settingsQuery.data?.processingTime}
          />
          {quote && !quote.canOrder && (
            <p className="text-sm text-destructive">{t('cart.fixProblems')}</p>
          )}
          <CheckoutButton canOrder={Boolean(quote?.canOrder)} className="h-12" />
          <Link to="/catalog" className="block text-center text-sm opacity-75 hover:opacity-100">
            {t('cart.continueShopping')}
          </Link>
        </div>
      </div>
    </PageFrame>
  );
}
