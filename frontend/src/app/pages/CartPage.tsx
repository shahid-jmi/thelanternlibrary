import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import EmptyShelf from '@/app/components/EmptyShelf';
import { removeWithUndo } from '@/app/cart/removeWithUndo';
import { getErrorMessage } from '@/app/api/client';
import { usePublicSettings } from '@/app/queries/orders';
import { formatPrice } from '@/app/lib/format';
import PageFrame from '@/app/components/PageFrame';
import RetryMessage from '@/app/components/RetryMessage';
import { MAX_LINE_QUANTITY, cartLineKey, useCart } from '@/app/cart/CartContext';
import OrderSummary from '@/app/cart/OrderSummary';
import PaymentNote from '@/app/cart/PaymentNote';
import { useCartQuote } from '@/app/cart/useCartQuote';
import {
  CartLineThumb,
  CheckoutButton,
  EmptyCartLinks,
  PersonalizationSnippet,
  QuantityStepper,
} from '@/app/cart/CartLineParts';
import { usePageMeta } from '@/app/lib/usePageMeta';
import ContinueShopping from '@/app/components/ContinueShopping';
import LedgerSheet from '@/app/components/LedgerSheet';

export default function CartPage() {
  const { t } = useTranslation();
  const cart = useCart();
  // No state or country yet: delivery is priced at checkout, from the address.
  const { quoteQuery, quote, quoteLine } = useCartQuote();
  usePageMeta({ title: t('cart.title'), noindex: true });
  const settingsQuery = usePublicSettings();

  if (cart.lines.length === 0) {
    return (
      <PageFrame compact>
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 text-center">
          <EmptyShelf className="h-16 w-auto text-accent" />
          <h1 className="text-3xl">{t('cart.emptyTitle')}</h1>
          <p className="opacity-70">{t('cart.emptyText')}</p>
          <EmptyCartLinks />
        </div>
      </PageFrame>
    );
  }

  const total = quote ? (quote.total ?? quote.subtotal) : null;
  const canOrder = Boolean(quote?.canOrder);

  return (
    <PageFrame>
      <div className="mb-6 sm:mb-8">
        <h1 className="text-3xl sm:text-4xl">{t('cart.title')}</h1>
        <p className="mt-2 text-sm opacity-70">{t('cart.itemCount', { count: cart.itemCount })}</p>
      </div>

      {quoteQuery.isError && (
        <RetryMessage
          message={getErrorMessage(quoteQuery.error)}
          retrying={quoteQuery.isFetching}
          onRetry={() => void quoteQuery.refetch()}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start lg:gap-8">
        {/* The cart, written up like a page of the shop's ledger. */}
        <LedgerSheet>
          {cart.lines.map((line) => {
            const priced = quoteLine(line);
            const maxQuantity = Math.min(MAX_LINE_QUANTITY, priced?.available ?? MAX_LINE_QUANTITY);
            const unitPrice = priced?.unitPrice ?? line.price;
            const title = priced?.title ?? line.title;
            const href = `/${line.itemType}/${line.itemId}`;

            return (
              <li key={cartLineKey(line)} className="flex gap-3 py-4 sm:gap-5 sm:py-5">
                <Link to={href} tabIndex={-1} aria-hidden="true" className="shrink-0">
                  <CartLineThumb
                    line={line}
                    framed
                    className="w-16 sm:w-[4.5rem]"
                    iconClassName="h-5 w-5"
                  />
                </Link>

                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link to={href} className="line-clamp-2 leading-snug hover:text-ember">
                        {title}
                      </Link>
                      {line.subtitle && (
                        <p className="truncate text-sm opacity-70">{line.subtitle}</p>
                      )}
                      <p className="mt-0.5 text-sm opacity-75">{formatPrice(unitPrice)}</p>
                      <PersonalizationSnippet line={line} className="mt-1.5 text-sm" />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeWithUndo(cart, line, title, t)}
                      aria-label={t('cart.removeItem', { title })}
                      title={t('cart.remove')}
                      className="-me-1 -mt-1 inline-flex h-9 shrink-0 items-center justify-center rounded-sm px-2 text-sm underline decoration-border underline-offset-4 opacity-70 transition hover:text-destructive hover:decoration-destructive hover:opacity-100"
                    >
                      {t('cart.remove')}
                    </button>
                  </div>

                  {priced?.problem && (
                    <p className="mt-1 text-sm text-destructive">{priced.problem}</p>
                  )}

                  <div className="mt-auto flex items-center justify-between gap-3 pt-3">
                    <QuantityStepper line={line} max={maxQuantity} />
                    <p className="text-base">{formatPrice(unitPrice * line.quantity)}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </LedgerSheet>

        <div className="space-y-4 lg:sticky lg:top-24">
          <OrderSummary
            quote={quote}
            loading={quoteQuery.isFetching}
            processingTime={settingsQuery.data?.processingTime}
            inCart
            receipt
          />
          {/* Desktop: checkout under the summary. Phones use the bar below. */}
          <div className="hidden space-y-4 lg:block">
            {quote && !quote.canOrder && (
              <p className="text-sm text-destructive">{t('cart.fixProblems')}</p>
            )}
            <CheckoutButton canOrder={canOrder} checking={!quote && quoteQuery.isFetching} />
            <PaymentNote />
          </div>
          <ContinueShopping className="tap-target w-full justify-center text-sm opacity-75 hover:opacity-100" />
        </div>
      </div>

      {/* Phones and tablets: total and Checkout pinned to the bottom of the
          screen. Sticky, so it lets go above the footer. */}
      <div className="sticky bottom-0 z-30 -mx-4 mt-8 border-t border-border bg-card-solid px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_20px_-12px_rgb(var(--shadow-ink)/calc(0.3*var(--shadow-k)))] sm:-mx-6 sm:px-6 lg:hidden">
        {quote && !quote.canOrder && (
          <p className="mb-2 text-xs text-destructive">{t('cart.fixProblems')}</p>
        )}
        <div className="flex items-center gap-4">
          <div className="min-w-0">
            <p className="text-xs opacity-70">{t('cart.total')}</p>
            <p className="text-xl leading-tight text-ember">
              {total !== null ? formatPrice(total) : '—'}
            </p>
            {quote && quote.total === null && (
              <p className="truncate text-xs opacity-70">{t('cart.plusDelivery')}</p>
            )}
          </div>
          <CheckoutButton
            canOrder={canOrder}
            checking={!quote && quoteQuery.isFetching}
            className="flex-1"
          />
        </div>
        <PaymentNote className="mt-2" />
      </div>
    </PageFrame>
  );
}
