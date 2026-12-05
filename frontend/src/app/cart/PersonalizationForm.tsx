import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, PenLine } from 'lucide-react';
import type { PersonalizationSpec } from '@/app/api/types';
import { cn } from '@/app/lib/cn';
import { toast } from '@/app/lib/toast';
import { fieldClass } from '@/app/components/FormField';
import { canBuy, type CartableItem } from '@/app/cart/AddToCartButton';
import { useCart, useCartDrawer } from '@/app/cart/CartContext';
import { messageLength, newLineId } from '@/app/lib/personalization';

/** The in-page anchor product cards link to ("Personalize"). */
export const PERSONALIZE_ANCHOR = 'personalize';
/** The form's id, so buttons elsewhere (desktop row, phone buy bar) can submit it. */
export const PERSONALIZE_FORM_ID = 'personalize-form';

// A half-written message survives a reload or a look at another page, for
// this tab only. Cleared once it goes into the cart.
const draftKey = (itemId: string) => `lantern-personalization-draft:${itemId}`;

function loadDraft(itemId: string): string {
  try {
    return sessionStorage.getItem(draftKey(itemId)) ?? '';
  } catch {
    return '';
  }
}

function saveDraft(itemId: string, message: string): void {
  try {
    if (message) sessionStorage.setItem(draftKey(itemId), message);
    else sessionStorage.removeItem(draftKey(itemId));
  } catch {
    // Storage unavailable: the draft just won't survive a reload.
  }
}

/** The submit button for the form, wherever it sits on the page. */
export function PersonalizeSubmitButton({
  item,
  className,
}: {
  item: CartableItem;
  className?: string;
}) {
  const { t } = useTranslation();
  const buyable = canBuy(item);
  return (
    <button
      type="submit"
      form={PERSONALIZE_FORM_ID}
      disabled={!buyable}
      className={cn(
        'inline-flex h-12 items-center justify-center gap-2 rounded-sm bg-primary px-6 text-base text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55',
        className
      )}
    >
      {buyable ? t('cart.add') : t('book.unavailable')}
    </button>
  );
}

/**
 * The message box of a personalized product. Submitting it (from any
 * PersonalizeSubmitButton) puts the item in the cart as its own line with the
 * message, so the same product can be ordered with different messages.
 */
export default function PersonalizationForm({
  item,
  spec,
  className,
}: {
  item: CartableItem;
  spec: PersonalizationSpec;
  className?: string;
}) {
  const { t } = useTranslation();
  const cart = useCart();
  const { openDrawer } = useCartDrawer();
  const [message, setMessage] = useState(() => loadDraft(item.itemId));
  const [error, setError] = useState('');
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => saveDraft(item.itemId, message), [item.itemId, message]);

  const length = messageLength(message);
  const overLimit = length > spec.maxLength;
  const label = spec.label || t('personalization.defaultLabel');

  const showProblem = (text: string) => {
    setError(text);
    fieldRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    fieldRef.current?.focus({ preventScroll: true });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!canBuy(item)) return;
    if (!message.trim()) return showProblem(t('personalization.errorEmpty', { label }));
    if (overLimit) {
      return showProblem(
        t('personalization.errorTooLong', { count: length, limit: spec.maxLength })
      );
    }
    if (!cart.hasRoom) return showProblem(t('personalization.errorCartFull'));

    const {
      isAvailable: _isAvailable,
      stockStatus: _stockStatus,
      needsPersonalization: _needsPersonalization,
      ...line
    } = item;
    cart.add({ ...line, lineId: newLineId(), personalization: message.trim() });
    setMessage('');
    toast.success(t('toast.addedToCart'), {
      description: item.title,
      action: { label: t('cart.viewCart'), onClick: () => openDrawer() },
    });
  };

  return (
    <form
      id={PERSONALIZE_FORM_ID}
      onSubmit={submit}
      noValidate
      className={cn('scroll-mt-24', className)}
    >
      <label
        id={PERSONALIZE_ANCHOR}
        htmlFor="personalization-message"
        className="mb-1.5 flex scroll-mt-24 items-center gap-1.5 text-sm tracking-[0.01em] opacity-85"
      >
        <PenLine aria-hidden="true" className="h-4 w-4 text-accent" />
        {label}
      </label>
      <textarea
        ref={fieldRef}
        id="personalization-message"
        dir="auto"
        rows={5}
        value={message}
        onChange={(event) => {
          setMessage(event.target.value);
          if (error) setError('');
        }}
        placeholder={t('personalization.placeholder')}
        aria-invalid={Boolean(error) || overLimit}
        aria-describedby="personalization-count personalization-error"
        className={cn(
          'min-h-32 resize-y py-2.5 leading-relaxed',
          fieldClass(Boolean(error) || overLimit)
        )}
      />
      <div className="mt-1.5 flex items-start justify-between gap-3 text-xs">
        <p
          id="personalization-error"
          role="alert"
          className={cn('flex items-center gap-1 text-destructive', !error && 'invisible')}
        >
          {error && <AlertCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />}
          {error || ' '}
        </p>
        <p
          id="personalization-count"
          aria-live="polite"
          className={cn('shrink-0', overLimit ? 'text-destructive' : 'opacity-60')}
        >
          {t('personalization.count', { count: length, limit: spec.maxLength })}
        </p>
      </div>
    </form>
  );
}
