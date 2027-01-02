import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ChevronDown, Copy, ShoppingBag, Truck } from 'lucide-react';
import type { DeliverySpeed, OrderQuote, PaymentPlan, PublicOrder } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { usePublicSettings } from '@/app/queries/orders';
import { formatPrice } from '@/app/lib/format';
import { scrollIntoViewCentered } from '@/app/lib/scroll';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import RetryMessage from '@/app/components/RetryMessage';
import { useCart } from '@/app/cart/CartContext';
import { useCustomer } from '@/app/auth/CustomerContext';
import CheckoutForm from '@/app/cart/CheckoutForm';
import OrderSummary from '@/app/cart/OrderSummary';
import CouponField from '@/app/cart/CouponField';
import GiftCardField from '@/app/cart/GiftCardField';
import WelcomeOfferCard from '@/app/cart/WelcomeOfferCard';
import OnlinePayment from '@/app/cart/OnlinePayment';
import { preloadRazorpay } from '@/app/lib/razorpay';
import { useCartQuote } from '@/app/cart/useCartQuote';
import { thumbAspect } from '@/app/cart/CartLineParts';
import { setDeliveryState, useDeliveryState } from '@/app/cart/deliveryState';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { HOME_COUNTRY } from '@/app/lib/countries';
import {
  clearPlacedOrder,
  guestOrderUrl,
  readPlacedOrder,
  savePlacedOrder,
} from '@/app/lib/placedOrder';
import { toast } from '@/app/lib/toast';
import ContinueShopping from '@/app/components/ContinueShopping';
import SprigFrame from '@/app/components/SprigFrame';
import Postmark from '@/app/components/Postmark';
import { cn } from '@/app/lib/cn';
import { buttonClasses } from '@/app/components/ui/Button';

export default function CheckoutPage() {
  const { t } = useTranslation();
  const cart = useCart();
  const [country, setCountry] = useState(HOME_COUNTRY);
  // Starts with the state picked in the cart, if any, so delivery is priced
  // straight away; a saved address replaces it.
  const [cartState] = useDeliveryState();
  const [state, setState] = useState(cartState);
  const changeState = (value: string) => {
    setState(value);
    setDeliveryState(value);
  };
  const [couponCode, setCouponCode] = useState('');
  const [paymentPlan, setPaymentPlan] = useState<PaymentPlan>('prepaid');
  const [deliverySpeed, setDeliverySpeed] = useState<DeliverySpeed>('standard');
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftCardCode, setGiftCardCode] = useState('');
  usePageMeta({ title: t('checkout.title'), noindex: true });
  // The confirmation is kept for this tab, so a refresh, or Back and then
  // Forward, brings it back (the cart is empty by then). Only an order placed
  // just now opens the payment window by itself.
  const [restored] = useState(() => (cart.lines.length > 0 ? null : readPlacedOrder()));
  const [placed, setPlaced] = useState<PublicOrder | null>(restored?.order ?? null);
  const [paidOnline, setPaidOnline] = useState(restored?.paidOnline ?? false);
  useEffect(() => {
    if (placed) savePlacedOrder({ order: placed, paidOnline });
  }, [placed, paidOnline]);
  // Something in the cart means a new checkout: forget the last order here
  // (its own page and link still have it).
  const hasLines = cart.lines.length > 0;
  useEffect(() => {
    if (!hasLines) return;
    clearPlacedOrder();
    setPlaced(null);
    setPaidOnline(false);
  }, [hasLines]);
  const { quoteQuery, quote } = useCartQuote({
    country,
    state: state || undefined,
    couponCode: couponCode || undefined,
    paymentPlan,
    giftWrap,
    giftCardCode: giftCardCode || undefined,
    deliverySpeed,
  });
  // When the page changes a choice the customer made, it says so beside that
  // choice until they pick again — otherwise COD could turn into "pay online"
  // with only a button label to show for it.
  const [paymentSwitched, setPaymentSwitched] = useState(false);
  const [deliverySwitched, setDeliverySwitched] = useState(false);
  const choosePaymentPlan = (plan: PaymentPlan) => {
    setPaymentPlan(plan);
    setPaymentSwitched(false);
  };
  const chooseDeliverySpeed = (speed: DeliverySpeed) => {
    setDeliverySpeed(speed);
    setDeliverySwitched(false);
  };
  // COD can stop applying (another state, a bigger cart): fall back to paying first.
  useEffect(() => {
    if (paymentPlan === 'cod' && quote && !quote.cod.available) {
      setPaymentPlan('prepaid');
      setPaymentSwitched(true);
    }
  }, [paymentPlan, quote]);
  // Paying online: fetch Razorpay's script while the form is filled in, so
  // the payment window doesn't wait on it (slow on phones) once the order is placed.
  useEffect(() => {
    if (paymentPlan === 'prepaid') preloadRazorpay();
  }, [paymentPlan]);
  // Express isn't offered for every state: fall back to standard.
  useEffect(() => {
    if (deliverySpeed === 'express' && quote && !quote.express) {
      setDeliverySpeed('standard');
      setDeliverySwitched(true);
    }
  }, [deliverySpeed, quote]);
  // Folded behind one quiet link: an open code box at the top of checkout
  // sends people off hunting for codes. Opens by itself once one is applied.
  const couponField = (className: string) => (
    <div className={className}>
      {/* The welcome offer: sign in for it, or applied for a first order. */}
      <WelcomeOfferCard appliedCode={couponCode} onApply={setCouponCode} className="mb-3" />
      <CodesDisclosure className="" open={Boolean(couponCode || giftCardCode)}>
        <CouponField
          appliedCode={couponCode}
          onApply={setCouponCode}
          quote={quote}
          loading={quoteQuery.isFetching}
        />
        <GiftCardField
          appliedCode={giftCardCode}
          onApply={setGiftCardCode}
          quote={quote}
          loading={quoteQuery.isFetching}
          className="mt-4"
        />
      </CodesDisclosure>
    </div>
  );
  const settingsQuery = usePublicSettings();
  const successRef = useRef<HTMLDivElement>(null);
  const { isSignedIn } = useCustomer();

  // The long form collapses to a short message on success, which can leave a
  // phone scrolled past it — bring the message into view.
  useEffect(() => {
    if (placed && successRef.current) scrollIntoViewCentered(successRef.current);
  }, [placed]);

  if (placed) {
    const order = placed;
    // Online orders open Razorpay straight away; until it's paid the order
    // is only held for a short while.
    const awaitingOnline = Boolean(order.payment) && !paidOnline;
    const message = order.payment
      ? paidOnline
        ? t('payment.placedPaid')
        : t('payment.placedAwaiting')
      : order.paymentStatus === 'paid'
        ? t('payment.placedPaid')
        : t('order.successCod');
    return (
      <PageFrame>
        <div
          ref={successRef}
          className="relative mx-auto max-w-xl bg-card p-2.5 shadow-[0_2px_4px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_20px_44px_rgb(var(--shadow-ink)/calc(0.12*var(--shadow-k)))] lg:p-3"
        >
          {/* The sprig-cornered frame of checkout, sign-in and the invitation. */}
          <SprigFrame />
          <div className="relative px-6 pb-9 pt-10 text-center sm:px-12">
            {/* The order, just posted: a Srinagar postmark stamped onto the
                card as it opens (once; not again when the page is restored,
                and not at all with reduced motion). */}
            <span className={cn('mx-auto block w-fit', !restored && 'postmark-stamp')}>
              <Postmark
                place={t('contact.postmarkCity')}
                className="h-24 w-24 text-ember/80 sm:h-28 sm:w-28"
              />
            </span>
            <h1 className="mt-5 text-2xl sm:text-3xl">
              {/* "Placed" only once it's paid (or needs no online payment):
                  until then the order is only held. */}
              {awaitingOnline
                ? t('checkout.awaitingTitle', { number: order.orderNumber })
                : t('checkout.placedTitle', { number: order.orderNumber })}
            </h1>
            <p className="mx-auto mt-3 max-w-sm leading-7 opacity-80">{message}</p>
            {order.payment && (
              <div className="mx-auto mt-5 max-w-sm">
                <OnlinePayment
                  orderId={order._id}
                  token={order.accessToken}
                  session={order.payment}
                  autoStart={!restored}
                  onPaid={() => setPaidOnline(true)}
                />
                {awaitingOnline && order.payment.expiresAt && (
                  <p className="mt-2 text-xs opacity-70">
                    {t('payment.holdUntil', {
                      time: new Date(order.payment.expiresAt).toLocaleTimeString(undefined, {
                        hour: 'numeric',
                        minute: '2-digit',
                      }),
                    })}
                  </p>
                )}
              </div>
            )}

            <div className="mt-7 border-y border-dashed border-border py-4 text-start text-sm">
              <ul className="space-y-2.5">
                {order.items.map((item, index) => (
                  <li key={index} className="flex justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block leading-snug">
                        <span className="opacity-70">{item.quantity} × </span>
                        {item.title}
                      </span>
                      {item.subtitle && (
                        <span className="block truncate text-xs opacity-70">{item.subtitle}</span>
                      )}
                      {item.hasPersonalization && (
                        <span className="block text-xs opacity-70">
                          {t('personalization.included')}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 tabular-nums">{formatPrice(item.lineTotal)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 space-y-1.5 border-t border-dashed border-border pt-3">
                <div className="flex justify-between">
                  <span className="opacity-70">{t('cart.subtotal')}</span>
                  <span className="tabular-nums">{formatPrice(order.subtotal)}</span>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between text-ember">
                    <span>
                      {order.couponCode
                        ? t('cart.discountWithCode', { code: order.couponCode })
                        : t('cart.discount')}
                    </span>
                    <span className="tabular-nums">−{formatPrice(order.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="opacity-70">
                    {t(
                      order.deliverySpeed === 'express' ? 'cart.deliveryExpress' : 'cart.delivery'
                    )}
                  </span>
                  <span className="tabular-nums">
                    {order.deliveryCharge === 0
                      ? t('cart.free')
                      : formatPrice(order.deliveryCharge)}
                  </span>
                </div>
                {order.codFee > 0 && (
                  <div className="flex justify-between">
                    <span className="opacity-70">{t('cart.codFee')}</span>
                    <span className="tabular-nums">{formatPrice(order.codFee)}</span>
                  </div>
                )}
                {order.giftWrapFee > 0 && (
                  <div className="flex justify-between">
                    <span className="opacity-70">{t('gift.wrapRow')}</span>
                    <span className="tabular-nums">{formatPrice(order.giftWrapFee)}</span>
                  </div>
                )}
                {order.giftCardAmount > 0 && (
                  <div className="flex justify-between text-ember">
                    <span>{t('giftCard.row', { code: order.giftCardCode })}</span>
                    <span className="tabular-nums">−{formatPrice(order.giftCardAmount)}</span>
                  </div>
                )}
                {/* The receipt's double rule above the total, as in the cart. */}
                <div className="mt-3! flex items-baseline justify-between border-t-[3px] border-double border-border pt-3 text-lg">
                  <span>{t('cart.total')}</span>
                  <span className="text-ember tabular-nums">{formatPrice(order.total)}</span>
                </div>
              </div>
            </div>
            {order.deliveryEstimate && (
              <p className="mt-4 inline-flex items-center gap-2 text-sm opacity-75">
                <Truck aria-hidden="true" className="h-4 w-4 text-accent" />
                {t('cart.deliveryEstimate', { estimate: order.deliveryEstimate })}
              </p>
            )}

            <div className="mt-7 flex flex-col gap-3">
              {(isSignedIn || order.accessToken) && (
                <Link
                  to={
                    isSignedIn
                      ? `/account/orders/${order._id}`
                      : `/order/${order._id}?token=${encodeURIComponent(order.accessToken!)}`
                  }
                  className={buttonClasses({ variant: 'ember-outline' })}
                >
                  {t('checkout.viewOrder')}
                </Link>
              )}
              {!isSignedIn && order.accessToken && (
                <>
                  <CopyOrderLink order={order} />
                  <p className="text-xs opacity-70">{t('guestOrder.keepLink')}</p>
                </>
              )}
              <ContinueShopping className="tap-target mt-1 text-sm opacity-75 hover:opacity-100" />
            </div>
          </div>
        </div>
      </PageFrame>
    );
  }

  if (cart.lines.length === 0) {
    return (
      <PageFrame compact>
        <StatusMessage>
          {t('cart.emptyText')}{' '}
          <Link to="/catalog" className="text-ember">
            {t('cart.browse')}
          </Link>
        </StatusMessage>
      </PageFrame>
    );
  }

  return (
    <PageFrame>
      <Link
        to="/cart"
        className="tap-target mb-5 gap-2 text-sm opacity-75 transition hover:opacity-100 lg:mb-8"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        {t('checkout.backToCart')}
      </Link>
      {/* The form's own heading names the step; the page title is for screen readers. */}
      <h1 className="sr-only">{t('checkout.title')}</h1>

      {/* Phones and tablets: what's being bought, folded up above the form. */}
      <MobileOrderSummary
        quote={quote}
        loading={quoteQuery.isFetching}
        itemCount={cart.itemCount}
        processingTime={settingsQuery.data?.processingTime}
      />
      {couponField('mb-6 lg:hidden')}

      {quoteQuery.isError && (
        <RetryMessage
          message={getErrorMessage(quoteQuery.error)}
          retrying={quoteQuery.isFetching}
          onRetry={() => void quoteQuery.refetch()}
        />
      )}
      {quote && !quote.canOrder && (
        <StatusMessage tone="error">
          {t('checkout.cartChanged')}{' '}
          <Link to="/cart" className="underline">
            {t('checkout.backToCart')}
          </Link>
        </StatusMessage>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_340px] lg:items-start">
        <CheckoutForm
          quote={quote}
          country={country}
          onCountryChange={setCountry}
          initialState={cartState}
          onStateChange={changeState}
          paymentPlan={paymentPlan}
          onPaymentPlanChange={choosePaymentPlan}
          paymentSwitched={paymentSwitched}
          deliverySpeed={deliverySpeed}
          onDeliverySpeedChange={chooseDeliverySpeed}
          deliverySwitched={deliverySwitched}
          giftWrap={giftWrap}
          onGiftWrapChange={setGiftWrap}
          onlinePayments={settingsQuery.data?.onlinePayments ?? false}
          priceCheckFailed={quoteQuery.isError && !quoteQuery.isFetching}
          onPlaced={setPlaced}
        />
        <div className="hidden lg:sticky lg:top-24 lg:block">
          {couponField('mb-4')}
          <OrderSummary
            quote={quote}
            loading={quoteQuery.isFetching}
            showItems
            processingTime={settingsQuery.data?.processingTime}
            receipt
          />
        </div>
      </div>
    </PageFrame>
  );
}

/**
 * Phones: a strip with the item count and total that opens to show each item
 * (with its cover) and the full summary — so customers can see what they're
 * ordering without scrolling past the whole form.
 */
function MobileOrderSummary({
  quote,
  loading,
  itemCount,
  processingTime,
}: {
  quote: OrderQuote | undefined;
  loading: boolean;
  itemCount: number;
  processingTime?: string;
}) {
  const { t } = useTranslation();
  const total = quote ? (quote.total ?? quote.subtotal - quote.discount) : null;

  return (
    <details className="group mb-6 rounded-sm border border-border bg-card lg:hidden">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
        <ShoppingBag aria-hidden="true" className="h-4 w-4 shrink-0 text-ember" />
        <span className="min-w-0 flex-1 text-sm">
          <span className="group-open:hidden">{t('checkout.showSummary')}</span>
          <span className="hidden group-open:inline">{t('checkout.hideSummary')}</span>
          <span className="ms-1.5 opacity-70">({t('cart.itemCount', { count: itemCount })})</span>
        </span>
        <span className="text-base text-ember">{total !== null ? formatPrice(total) : '—'}</span>
        <ChevronDown
          aria-hidden="true"
          className="h-4 w-4 shrink-0 opacity-65 transition group-open:rotate-180"
        />
      </summary>

      <div className="border-t border-border px-4 pb-4 pt-3">
        {quote && (
          <ul className="mb-3 space-y-3">
            {quote.lines.map((line) => (
              <li key={`${line.itemType}-${line.itemId}`} className="flex items-center gap-3">
                <span
                  className={`relative w-10 shrink-0 overflow-hidden rounded-sm border border-border bg-background ${thumbAspect(line.itemType)}`}
                >
                  {line.coverImageUrl && (
                    <img
                      src={line.coverImageUrl}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  )}
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span
                    className={`line-clamp-2 leading-snug ${line.problem ? 'text-destructive line-through' : ''}`}
                  >
                    {line.title}
                  </span>
                  <span className="text-xs opacity-70">× {line.quantity}</span>
                </span>
                <span className="shrink-0 text-sm">{formatPrice(line.lineTotal)}</span>
              </li>
            ))}
          </ul>
        )}
        {/* Subtotal, delivery and total, without repeating the item list. */}
        <OrderSummary
          bare
          receipt
          quote={quote}
          loading={loading}
          processingTime={processingTime}
        />
      </div>
    </details>
  );
}

/** "Have a code or gift card?" — a link that opens the two fields. */
function CodesDisclosure({
  open: applied,
  className,
  children,
}: {
  open: boolean;
  className: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(applied);
  const panelId = useId();

  return (
    <div className={className}>
      {open || applied ? (
        <div id={panelId}>{children}</div>
      ) : (
        <button
          type="button"
          aria-expanded={false}
          onClick={() => setOpen(true)}
          className="tap-target text-sm underline decoration-border underline-offset-4 opacity-80 transition hover:text-ember hover:decoration-ember hover:opacity-100"
        >
          {t('checkout.haveCode')}
        </button>
      )}
    </div>
  );
}

/** Guests: copy the order's private link, the only way back to it without an email. */
function CopyOrderLink({ order }: { order: PublicOrder }) {
  const { t } = useTranslation();
  const url = guestOrderUrl(order);
  if (!url) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t('guestOrder.linkCopied'));
    } catch {
      toast.error(t('guestOrder.copyFailed'));
    }
  };
  return (
    <button
      type="button"
      onClick={() => void copy()}
      className={buttonClasses({ variant: 'ember-outline' })}
    >
      <Copy aria-hidden="true" className="h-4 w-4" />
      {t('guestOrder.copyLink')}
    </button>
  );
}
