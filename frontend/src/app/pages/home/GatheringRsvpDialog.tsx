import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Loader2, X } from 'lucide-react';
import { GATHERING_MAX_SEATS_PER_REGISTRATION, type PublicGathering } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { useRegisterForGathering } from '@/app/queries/gatherings';
import { validateRequired } from '@/app/lib/validation';
import { useValidatedField } from '@/app/lib/useValidatedField';
import { lockPageScroll } from '@/app/lib/scrollLock';
import { formatEventDate } from '@/app/lib/format';
import { FieldInput, FieldSelect, FieldTextArea } from '@/app/components/FormField';
import { revealErrorsOnSubmit } from '@/app/lib/scroll';

type PhoneErrorKey = 'validation.required' | 'chaiKhana.rsvp.phoneInvalid';
type EmailErrorKey = 'validation.emailInvalid';

const validatePhone = (value: string): PhoneErrorKey | undefined => {
  if (!value.trim()) return 'validation.required';
  const digits = value.replace(/\D/g, '').length;
  return /^\+?[\d\s\-()]+$/.test(value.trim()) && digits >= 7 && digits <= 15
    ? undefined
    : 'chaiKhana.rsvp.phoneInvalid';
};

const validateOptionalEmail = (value: string): EmailErrorKey | undefined =>
  !value.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
    ? undefined
    : 'validation.emailInvalid';

/**
 * "Save your seat" form for the live Chai Khana gathering, in a modal over
 * the homepage. No account needed: name and phone (for a WhatsApp reminder),
 * optional email, seats and a note.
 */
export default function GatheringRsvpDialog({
  gathering,
  onClose,
}: {
  gathering: PublicGathering;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const register = useRegisterForGathering();
  const firstFieldRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const name = useValidatedField(validateRequired);
  const phone = useValidatedField(validatePhone);
  const email = useValidatedField(validateOptionalEmail);
  const [seats, setSeats] = useState('1');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [bookedSeats, setBookedSeats] = useState<number | null>(null);

  const maxSeats = Math.min(
    GATHERING_MAX_SEATS_PER_REGISTRATION,
    gathering.seatsLeft ?? GATHERING_MAX_SEATS_PER_REGISTRATION
  );

  useEffect(() => {
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    firstFieldRef.current?.querySelector('input')?.focus();
    const unlockScroll = lockPageScroll();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      unlockScroll();
      document.removeEventListener('keydown', onKey);
      returnFocusRef.current?.focus?.();
    };
  }, [onClose]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const errors = [name.validateNow(), phone.validateNow(), email.validateNow()];
    if (errors.some(Boolean)) return;

    setError('');
    try {
      const result = await register.mutateAsync({
        id: gathering._id,
        payload: {
          name: name.value.trim(),
          phone: phone.value.trim(),
          email: email.value.trim() || undefined,
          seats: Number(seats),
          note: note.trim() || undefined,
        },
      });
      setBookedSeats(result.seats);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  };

  // Portalled to <body>: the page content sits in its own stacking layer
  // (Shell), which would otherwise trap the dialog under the vignette.
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label={t('chaiKhana.rsvp.close')}
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rsvp-title"
        className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-md border border-border bg-card shadow-2xl sm:rounded-md"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border/80 px-6 py-5">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-accent">
              {t('chaiKhana.rsvp.eyebrow')}
            </p>
            <h2 id="rsvp-title" className="mt-1 text-2xl italic">
              {gathering.title}
            </h2>
            <p className="mt-1 text-sm opacity-70">
              {formatEventDate(gathering.startsAt, i18n.language)} · {gathering.venue}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('chaiKhana.rsvp.close')}
            className="inline-flex size-[44px] shrink-0 items-center justify-center rounded-sm border border-border transition hover:bg-secondary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {bookedSeats !== null ? (
          <div className="flex flex-col items-center px-6 py-10 text-center">
            <CheckCircle2 className="h-12 w-12 text-ember" strokeWidth={1.5} />
            <p className="mt-4 text-2xl italic">{t('chaiKhana.rsvp.successTitle')}</p>
            <p className="mt-2 max-w-sm leading-7 opacity-80">
              {t('chaiKhana.rsvp.successBody', { count: bookedSeats })}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 inline-flex h-11 items-center rounded-sm bg-ember px-6 text-sm text-ember-foreground transition hover:brightness-110"
            >
              {t('chaiKhana.rsvp.done')}
            </button>
          </div>
        ) : (
          <form onSubmit={revealErrorsOnSubmit(submit)} noValidate className="px-6 pb-6 pt-5">
            <div ref={firstFieldRef}>
              <FieldInput
                id="rsvp-name"
                label={t('chaiKhana.rsvp.name')}
                autoComplete="name"
                value={name.value}
                onChange={name.onChange}
                onBlur={name.onBlur}
                error={name.error ? t(name.error) : undefined}
              />
            </div>
            <FieldInput
              id="rsvp-phone"
              type="tel"
              dir="ltr"
              label={t('chaiKhana.rsvp.phone')}
              hint={t('chaiKhana.rsvp.phoneHint')}
              autoComplete="tel"
              placeholder="+91 98765 43210"
              value={phone.value}
              onChange={phone.onChange}
              onBlur={phone.onBlur}
              error={phone.error ? t(phone.error) : undefined}
            />
            <div className="grid gap-x-4 sm:grid-cols-[1fr_8rem]">
              <FieldInput
                id="rsvp-email"
                type="email"
                dir="ltr"
                label={t('chaiKhana.rsvp.email')}
                autoComplete="email"
                value={email.value}
                onChange={email.onChange}
                onBlur={email.onBlur}
                error={email.error ? t(email.error) : undefined}
              />
              <FieldSelect
                id="rsvp-seats"
                label={t('chaiKhana.rsvp.seats')}
                value={seats}
                onChange={setSeats}
              >
                {Array.from({ length: Math.max(maxSeats, 1) }, (_, index) => (
                  <option key={index + 1} value={index + 1}>
                    {index + 1}
                  </option>
                ))}
              </FieldSelect>
            </div>
            <FieldTextArea
              id="rsvp-note"
              label={t('chaiKhana.rsvp.note')}
              value={note}
              onChange={setNote}
            />

            {error && <p className="mb-3 text-sm text-destructive">{error}</p>}

            <button
              disabled={register.isPending}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-sm bg-ember text-sm uppercase tracking-label text-ember-foreground transition hover:brightness-110 disabled:opacity-60"
            >
              {register.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t('chaiKhana.rsvp.submit')}
            </button>
            <p className="mt-3 text-center text-xs italic opacity-65">
              {t('chaiKhana.rsvp.privacy')}
            </p>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
