import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Clock } from 'lucide-react';
import { cn } from '@/app/lib/cn';
import AutumnLeaf from '@/app/components/AutumnLeaf';
import BottomSheet from '@/app/components/BottomSheet';
import { PHONE_QUERY } from '@/app/components/DatePicker';
import { POPOVER_SHEET, useAnchoredPopover } from '@/app/lib/useAnchoredPopover';

const pad = (value: number) => String(value).padStart(2, '0');
const POPOVER_WIDTH = 256;
const POPOVER_HEIGHT = 300;
const MINUTES = [0, 15, 30, 45];
const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

/** "HH:mm" → its parts on a 12-hour clock. */
const parse = (value: string) => {
  const match = /^(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  return { hour12: hours % 12 || 12, minute: Number(match[2]), pm: hours >= 12 };
};
const compose = (hour12: number, minute: number, pm: boolean) =>
  `${pad((hour12 % 12) + (pm ? 12 : 0))}:${pad(minute)}`;

/**
 * The time half of a date-and-time field, matching DatePicker: the field
 * shows "6:30 pm", and the sheet offers the twelve hours, quarter-hour
 * minutes and am / pm. Each choice applies at once; Done or Escape closes.
 * Values stay "HH:mm" (24-hour), as a native time input gives.
 */
export default function TimePicker({
  id,
  value,
  onChange,
  onBlur,
  disabled = false,
  invalid = false,
  describedBy,
  className,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  className?: string;
}) {
  const { t, i18n } = useTranslation();
  const rtl = i18n.dir() === 'rtl';
  const locale = i18n.language === 'ur' ? 'ur-IN' : 'en-IN';
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  // Phones get the choices in a slide-up sheet instead of a floating one.
  const [sheet, setSheet] = useState(false);
  const parts = parse(value);

  const timeFormat = new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  const display = parts
    ? timeFormat.format(
        new Date(2000, 0, 1, (parts.hour12 % 12) + (parts.pm ? 12 : 0), parts.minute)
      )
    : '';
  // "am" / "pm" in the page's language, from the browser's own clock words.
  const period = (pm: boolean) =>
    new Intl.DateTimeFormat(locale, { hour: 'numeric', hour12: true })
      .formatToParts(new Date(2000, 0, 1, pm ? 18 : 9))
      .find((part) => part.type === 'dayPeriod')?.value ?? (pm ? 'pm' : 'am');

  const close = useCallback(
    (returnFocus = true) => {
      setOpen(false);
      if (returnFocus) triggerRef.current?.focus();
      onBlur?.();
    },
    [onBlur]
  );
  const closeOutside = useCallback(() => close(false), [close]);
  const { position } = useAnchoredPopover({
    open: open && !sheet,
    triggerRef,
    popoverRef,
    width: POPOVER_WIDTH,
    height: POPOVER_HEIGHT,
    rtl,
    onOutside: closeOutside,
  });
  const shown = position !== null || (sheet && open);

  // Start on the chosen hour (or the first one) when the sheet opens.
  useEffect(() => {
    if (!shown) return;
    const target =
      popoverRef.current?.querySelector<HTMLButtonElement>('[data-hour][aria-pressed="true"]') ??
      popoverRef.current?.querySelector<HTMLButtonElement>('[data-hour]');
    target?.focus();
  }, [shown]);

  // Nothing chosen yet: an hour alone means on the hour, in the evening.
  const current = parts ?? { hour12: 6, minute: 0, pm: true };
  const set = (next: Partial<typeof current>) => {
    const merged = { ...current, ...next };
    onChange(compose(merged.hour12, merged.minute, merged.pm));
  };

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  };

  const choice = (selected: boolean) =>
    cn(
      sheet
        ? 'flex h-11 items-center justify-center rounded-full text-base tabular-nums transition'
        : 'flex h-9 items-center justify-center rounded-full text-sm tabular-nums transition',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--leaf)]/50',
      selected
        ? 'bg-[var(--leaf)] text-primary-foreground shadow-[0_4px_10px_-4px_var(--leaf)]'
        : 'hover:bg-[color:color-mix(in_srgb,var(--leaf)_12%,transparent)] hover:text-[color:var(--leaf)]'
    );

  const picker = (
    <>
      <p className="mb-2 flex items-center justify-center gap-2 text-base tracking-[0.02em]">
        <AutumnLeaf className="h-4 w-4 -rotate-[24deg]" />
        <span className="tabular-nums">{display || t('datePicker.time')}</span>
      </p>
      <div className="leaf-rule mb-2" aria-hidden="true" />

      <div role="group" aria-label={t('datePicker.hour')} className="grid grid-cols-4 gap-1">
        {HOURS.map((hour) => (
          <button
            key={hour}
            type="button"
            data-hour={hour}
            aria-pressed={parts?.hour12 === hour}
            onClick={() => set({ hour12: hour })}
            className={choice(parts?.hour12 === hour)}
          >
            {hour}
          </button>
        ))}
      </div>

      <div
        role="group"
        aria-label={t('datePicker.minutes')}
        className="mt-2 grid grid-cols-4 gap-1 border-t border-border/60 pt-2"
      >
        {MINUTES.map((minute) => (
          <button
            key={minute}
            type="button"
            aria-pressed={parts?.minute === minute}
            onClick={() => set({ minute })}
            className={choice(parts?.minute === minute)}
          >
            :{pad(minute)}
          </button>
        ))}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/60 pt-2">
        <div role="group" className="flex gap-1">
          {[false, true].map((pm) => (
            <button
              key={String(pm)}
              type="button"
              aria-pressed={parts ? parts.pm === pm : false}
              onClick={() => set({ pm })}
              className={cn(choice(parts ? parts.pm === pm : false), 'w-14')}
            >
              {period(pm)}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => close()}
          className="rounded-sm px-3 py-1.5 text-sm text-ember transition hover:bg-ember/[0.07]"
        >
          {t('datePicker.done')}
        </button>
      </div>
    </>
  );

  return (
    <div className="relative shrink-0">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => {
          if (open) return close();
          setSheet(window.matchMedia?.(PHONE_QUERY).matches ?? false);
          setOpen(true);
        }}
        aria-label={display ? `${t('datePicker.time')}: ${display}` : t('datePicker.time')}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className={cn(
          'flex h-11 items-center gap-2.5 text-start disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
      >
        <Clock aria-hidden="true" className="h-4 w-4 shrink-0 opacity-60" />
        {display ? (
          <span className="truncate tabular-nums">{display}</span>
        ) : (
          <span className="truncate italic opacity-70">{t('datePicker.time')}</span>
        )}
      </button>

      {!sheet &&
        position &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={t('datePicker.time')}
            dir={rtl ? 'rtl' : 'ltr'}
            onKeyDown={onKey}
            style={{ top: position.top, left: position.left, width: POPOVER_WIDTH }}
            className={POPOVER_SHEET}
          >
            {picker}
          </div>,
          document.body
        )}
      {sheet &&
        createPortal(
          <BottomSheet
            open={open}
            onClose={() => close()}
            title={t('datePicker.time')}
            closeLabel={t('datePicker.done')}
          >
            <div
              ref={popoverRef}
              dir={rtl ? 'rtl' : 'ltr'}
              onKeyDown={onKey}
              className="mx-auto max-w-sm pb-[env(safe-area-inset-bottom)]"
            >
              {picker}
            </div>
          </BottomSheet>,
          document.body
        )}
    </div>
  );
}
