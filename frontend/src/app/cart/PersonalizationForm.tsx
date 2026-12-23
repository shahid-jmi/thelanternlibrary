import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Check, PenLine } from 'lucide-react';
import type { PersonalizationSpec } from '@/app/api/types';
import { cn } from '@/app/lib/cn';
import { firstTimeThisSession, toast } from '@/app/lib/toast';
import { fieldClass } from '@/app/components/FormField';
import { canBuy, type CartableItem } from '@/app/cart/AddToCartButton';
import { useCart, useCartDrawer } from '@/app/cart/CartContext';
import { messageLength, newLineId } from '@/app/lib/personalization';
import { PERSONALIZE_ANCHOR, usePersonalizationEdit } from '@/app/cart/personalizationEdit';

/** The in-page anchor product cards link to ("Personalize"). */
export { PERSONALIZE_ANCHOR };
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

/**
 * True for a moment after another personalized copy of this item lands in
 * the cart. Read from the cart rather than the form, so every copy of the
 * button (desktop row, phone buy bar) says "Added" together.
 */
function useJustAdded(itemId: string) {
  const { lines } = useCart();
  const count = lines.filter((line) => line.itemId === itemId && line.personalization).length;
  const previous = useRef(count);
  const [justAdded, setJustAdded] = useState(false);
  useEffect(() => {
    const grew = count > previous.current;
    previous.current = count;
    // A line removed meanwhile cancels the "Added" (its timer was just cleared).
    setJustAdded(grew);
    if (!grew) return;
    const timer = window.setTimeout(() => setJustAdded(false), 1500);
    return () => window.clearTimeout(timer);
  }, [count]);
  return justAdded;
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
  const editing = usePersonalizationEdit(item.itemId).line;
  // The cleared message box alone can look like the message was lost: the
  // button itself confirms it went in, since the toast shows once a session.
  const justAdded = useJustAdded(item.itemId) && !editing;
  return (
    <button
      type="submit"
      form={PERSONALIZE_FORM_ID}
      disabled={!buyable && !editing}
      className={cn(
        'press inline-flex h-12 items-center justify-center gap-2 rounded-sm bg-ember px-6 text-base text-ember-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-55',
        className
      )}
    >
      {justAdded && <Check aria-hidden="true" className="h-5 w-5" />}
      <span aria-live="polite">
        {editing
          ? t('personalization.save')
          : justAdded
            ? t('cart.added')
            : buyable
              ? t('cart.add')
              : t('book.unavailable')}
      </span>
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
  // From the cart's Edit link: the line's message, to change in place.
  const edit = usePersonalizationEdit(item.itemId);
  const editing = edit.line;
  const [message, setMessage] = useState(() => editing?.personalization ?? loadDraft(item.itemId));
  const [error, setError] = useState('');
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  // The cart can load after the page (a signed-in cart comes from the
  // server), or the Edit link can be followed from this same page: fill the
  // box whenever a different line comes up for editing.
  const editKey = editing?.key ?? null;
  const [seenEditKey, setSeenEditKey] = useState(editKey);
  if (editKey !== seenEditKey) {
    setSeenEditKey(editKey);
    if (editing?.personalization) setMessage(editing.personalization);
  }
  // The draft is for a new line; an edit isn't saved as one.
  useEffect(() => {
    if (!editing) saveDraft(item.itemId, message);
  }, [editing, item.itemId, message]);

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
    if (!canBuy(item) && !editing) return;
    if (!message.trim()) return showProblem(t('personalization.errorEmpty', { label }));
    if (overLimit) {
      return showProblem(
        t('personalization.errorTooLong', { count: length, limit: spec.maxLength })
      );
    }
    if (editing) {
      cart.setPersonalization(editing.key, message.trim());
      setMessage(loadDraft(item.itemId));
      edit.stopEditing();
      toast.success(t('personalization.updated'), { description: item.title });
      openDrawer();
      return;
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
    // Shares the plain Add to Cart's flag: one "added" toast a session in all.
    if (!firstTimeThisSession('added-to-cart')) return;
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
      {editing && (
        <p className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs opacity-80">
          {t('personalization.editingNote')}
          <button
            type="button"
            onClick={() => {
              setMessage(loadDraft(item.itemId));
              setError('');
              edit.stopEditing();
            }}
            className="underline underline-offset-4 hover:text-ember"
          >
            {t('personalization.cancelEdit')}
          </button>
        </p>
      )}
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
          className={cn('shrink-0', overLimit ? 'text-destructive' : 'opacity-70')}
        >
          {t('personalization.count', { count: length, limit: spec.maxLength })}
        </p>
      </div>
    </form>
  );
}
