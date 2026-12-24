import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BookOpenText, Copy, PenLine, Printer, X } from 'lucide-react';
import type { OrderPersonalization as OrderPersonalizationData } from '@/app/api/types';
import { cn } from '@/app/lib/cn';
import { lockPageScroll } from '@/app/lib/scrollLock';
import { ADMIN_TOASTER_ID, toast } from '@/app/lib/toast';
import { messageLength } from '@/app/lib/personalization';

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * The message written for a personalized order line: a compact card (label,
 * length, the first lines) with Read and, for the admin, Copy. Read opens the
 * whole message in a dialog, so a long letter never stretches the order.
 */
export default function OrderPersonalization({
  personalization,
  itemTitle,
  orderNumber,
  admin = false,
  className,
}: {
  personalization: OrderPersonalizationData;
  /** The product it was written for, shown in the dialog title. */
  itemTitle: string;
  orderNumber?: string;
  /** Admin tools: Copy and Print. */
  admin?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const [reading, setReading] = useState(false);
  const label = personalization.label || t('personalization.defaultLabel');
  const length = messageLength(personalization.message);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(personalization.message);
      toast.success(t('personalization.copied'), { toasterId: ADMIN_TOASTER_ID });
    } catch {
      toast.error(t('personalization.copyFailed'), { toasterId: ADMIN_TOASTER_ID });
    }
  };

  const toolButton =
    'inline-flex h-8 items-center gap-1.5 rounded-sm border border-border bg-card px-2.5 text-xs transition hover:border-ember/60 hover:text-ember';

  return (
    <div
      className={cn(
        'rounded-sm border border-border/80 border-s-2 border-s-accent/70 bg-background/60 px-3 py-2.5',
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <PenLine aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-accent" />
        <span className="text-xs uppercase tracking-[0.12em] opacity-75">{label}</span>
        <span className="text-xs opacity-65">
          · {t('personalization.characters', { count: length })}
        </span>
        <span className="ms-auto flex gap-1.5">
          <button type="button" onClick={() => setReading(true)} className={toolButton}>
            <BookOpenText aria-hidden="true" className="h-3.5 w-3.5" />
            {t('personalization.read')}
          </button>
          {admin && (
            <button type="button" onClick={() => void copy()} className={toolButton}>
              <Copy aria-hidden="true" className="h-3.5 w-3.5" />
              {t('personalization.copy')}
            </button>
          )}
        </span>
      </div>
      <p
        className="mt-1.5 line-clamp-2 whitespace-pre-line text-sm italic leading-6 opacity-80"
        dir="auto"
      >
        {personalization.message}
      </p>

      {reading && (
        <MessageDialog
          title={label}
          subtitle={[orderNumber, itemTitle].filter(Boolean).join(' · ')}
          message={personalization.message}
          admin={admin}
          onCopy={() => void copy()}
          onClose={() => setReading(false)}
        />
      )}
    </div>
  );
}

function MessageDialog({
  title,
  subtitle,
  message,
  admin,
  onCopy,
  onClose,
}: {
  title: string;
  subtitle: string;
  message: string;
  admin: boolean;
  onCopy: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const returnFocus = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const unlockScroll = lockPageScroll();
    document.addEventListener('keydown', onKey);
    return () => {
      unlockScroll();
      document.removeEventListener('keydown', onKey);
      returnFocus?.focus?.();
    };
  }, [onClose]);

  // Prints just the message (large and clear), for writing or typing it out.
  const print = () => {
    const win = window.open('', '_blank', 'width=720,height=900');
    if (!win) return;
    win.document.write(
      `<!doctype html><html><head><title>${escapeHtml(subtitle || title)}</title>` +
        '<style>body{font-family:Georgia,serif;font-size:18px;line-height:1.7;max-width:640px;margin:48px auto;padding:0 24px;color:#111}' +
        'h1{font-size:13px;font-weight:normal;letter-spacing:.12em;text-transform:uppercase;color:#666;margin-bottom:28px}' +
        'p{white-space:pre-wrap;word-wrap:break-word;margin:0}</style></head><body>' +
        `<h1>${escapeHtml(subtitle ? `${subtitle} — ${title}` : title)}</h1>` +
        `<p dir="auto">${escapeHtml(message)}</p></body></html>`
    );
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="personalization-dialog-title"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-sm border border-border bg-popover text-popover-foreground shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
          <div className="min-w-0">
            <h2 id="personalization-dialog-title" className="text-lg tracking-[0.05em]">
              {title}
            </h2>
            {subtitle && <p className="truncate text-sm opacity-65">{subtitle}</p>}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t('cart.close')}
            className="inline-flex size-[44px] shrink-0 items-center justify-center rounded-sm border border-border transition hover:bg-secondary"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="overflow-y-auto px-6 py-5">
          <p className="whitespace-pre-wrap break-words text-base leading-8" dir="auto">
            {message}
          </p>
        </div>
        <footer className="flex flex-wrap items-center gap-2 border-t border-border px-6 py-3">
          <span className="me-auto text-xs opacity-65">
            {t('personalization.characters', { count: messageLength(message) })}
          </span>
          {admin && (
            <>
              <button
                type="button"
                onClick={print}
                className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-border px-3 text-sm transition hover:border-ember/60 hover:text-ember"
              >
                <Printer aria-hidden="true" className="h-4 w-4" />
                {t('personalization.print')}
              </button>
              <button
                type="button"
                onClick={onCopy}
                className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-ember px-3 text-sm text-ember-foreground transition hover:brightness-110"
              >
                <Copy aria-hidden="true" className="h-4 w-4" />
                {t('personalization.copy')}
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
