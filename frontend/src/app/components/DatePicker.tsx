import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/app/lib/cn';
import AutumnLeaf from '@/app/components/AutumnLeaf';
import BottomSheet from '@/app/components/BottomSheet';
import { POPOVER_SHEET, useAnchoredPopover } from '@/app/lib/useAnchoredPopover';

/*
 * Dates here are local calendar days written "YYYY-MM-DD", the same string a
 * native <input type="date"> uses, so callers and validators don't change.
 */

const pad = (value: number) => String(value).padStart(2, '0');
const toKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const fromKey = (key: string): Date | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
};
const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
/** Same day of the month where it exists (31 Jan + 1 month → 28/29 Feb). */
const addMonths = (date: Date, months: number) => {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(date.getDate(), lastDay));
};

/** Weeks start on Sunday, as on Indian wall calendars. */
const WEEK_START = 0;
const POPOVER_WIDTH = 304;
const POPOVER_HEIGHT = 392;
/** Below Tailwind's `sm`: phone screens. */
export const PHONE_QUERY = '(max-width: 639px)';

/** Six weeks always, so the popover keeps its height from month to month. */
function monthGrid(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() - WEEK_START + 7) % 7;
  const start = addDays(first, -offset);
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

export interface DatePickerProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  /** Earliest / latest choosable day, "YYYY-MM-DD". */
  min?: string;
  max?: string;
  invalid?: boolean;
  describedBy?: string;
  /** Show the × that empties the field. */
  clearable?: boolean;
  /** Classes for the trigger box (the field look comes from the caller). */
  className?: string;
}

/**
 * A themed calendar in place of the browser's own date picker: the field
 * shows the date in words ("Thu, 31 Dec 2026"), and a click anywhere on it
 * opens a paper sheet with the month, a Chinar leaf, and the days. The
 * chosen day takes the leaf's rust; today has a rust ring.
 *
 * Keyboard: arrows move a day / a week, Page Up/Down a month, Home/End the
 * week's ends, Enter chooses, Escape closes. In Urdu the grid runs right to
 * left and the arrows follow it.
 */
export default function DatePicker({
  id,
  value,
  onChange,
  onBlur,
  min,
  max,
  invalid = false,
  describedBy,
  clearable = true,
  className,
}: DatePickerProps) {
  const { t, i18n } = useTranslation();
  const rtl = i18n.dir() === 'rtl';
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  // Phones get the calendar in a slide-up sheet instead of a floating one.
  const [sheet, setSheet] = useState(false);
  const selected = fromKey(value);
  const today = new Date();
  const [focused, setFocused] = useState<Date>(() => selected ?? today);

  const minDate = min ? fromKey(min.slice(0, 10)) : null;
  const maxDate = max ? fromKey(max.slice(0, 10)) : null;
  const outOfRange = (day: Date) =>
    Boolean((minDate && day < minDate) || (maxDate && day > maxDate));

  // Indian date order ("Thu, 24 Dec 2026"), as elsewhere in the app.
  const locale = i18n.language === 'ur' ? 'ur-IN' : 'en-IN';
  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(
    focused
  );
  const weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  const weekdays = monthGrid(focused)
    .slice(0, 7)
    .map((day) => weekdayFormat.format(day));
  const dayLabel = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const display = selected
    ? new Intl.DateTimeFormat(locale, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(selected)
    : '';

  const close = useCallback(
    (returnFocus = true) => {
      setOpen(false);
      if (returnFocus) triggerRef.current?.focus();
      onBlur?.();
    },
    [onBlur]
  );

  const openPicker = () => {
    setFocused(selected ?? today);
    setSheet(window.matchMedia?.(PHONE_QUERY).matches ?? false);
    setOpen(true);
  };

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
  // The focused day follows the keyboard.
  useEffect(() => {
    if (!shown) return;
    popoverRef.current?.querySelector<HTMLButtonElement>(`[data-day="${toKey(focused)}"]`)?.focus();
  }, [shown, focused]);

  const choose = (day: Date) => {
    if (outOfRange(day)) return;
    onChange(toKey(day));
    close();
  };

  const onGridKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = rtl ? -1 : 1;
    const moves: Record<string, () => Date> = {
      ArrowRight: () => addDays(focused, step),
      ArrowLeft: () => addDays(focused, -step),
      ArrowDown: () => addDays(focused, 7),
      ArrowUp: () => addDays(focused, -7),
      PageDown: () => addMonths(focused, 1),
      PageUp: () => addMonths(focused, -1),
      Home: () => addDays(focused, -((focused.getDay() - WEEK_START + 7) % 7)),
      End: () => addDays(focused, 6 - ((focused.getDay() - WEEK_START + 7) % 7)),
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      setFocused(move());
    }
  };

  const onPopoverKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  };

  const todayKey = toKey(today);
  const selectedKey = selected ? toKey(selected) : '';

  const calendar = (
    <>
      <div className="mb-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setFocused(addMonths(focused, -1))}
          aria-label={t('datePicker.prevMonth')}
          className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-secondary hover:text-ember"
        >
          <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
        </button>
        <p className="flex items-center gap-2 text-base tracking-[0.02em]" aria-live="polite">
          <AutumnLeaf className="h-4 w-4 -rotate-[24deg]" />
          {monthLabel}
        </p>
        <button
          type="button"
          onClick={() => setFocused(addMonths(focused, 1))}
          aria-label={t('datePicker.nextMonth')}
          className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-secondary hover:text-ember"
        >
          <ChevronRight className="h-4 w-4 rtl:rotate-180" />
        </button>
      </div>

      <div className="leaf-rule mb-2" aria-hidden="true" />

      <div role="grid" aria-label={monthLabel} onKeyDown={onGridKey}>
        <div role="row" className="grid grid-cols-7">
          {weekdays.map((name) => (
            <span
              key={name}
              role="columnheader"
              className="py-1 text-center text-[11px] uppercase tracking-[0.1em] opacity-60"
            >
              {name}
            </span>
          ))}
        </div>
        {Array.from({ length: 6 }, (_, week) => (
          <div key={week} role="row" className="grid grid-cols-7">
            {monthGrid(focused)
              .slice(week * 7, week * 7 + 7)
              .map((day) => {
                const key = toKey(day);
                const inMonth = day.getMonth() === focused.getMonth();
                const isSelected = key === selectedKey;
                const isToday = key === todayKey;
                const disabled = outOfRange(day);
                return (
                  <div key={key} role="gridcell" className="flex justify-center py-0.5">
                    <button
                      type="button"
                      data-day={key}
                      tabIndex={key === toKey(focused) ? 0 : -1}
                      disabled={disabled}
                      aria-selected={isSelected}
                      aria-current={isToday ? 'date' : undefined}
                      aria-label={dayLabel.format(day)}
                      onClick={() => choose(day)}
                      className={cn(
                        sheet
                          ? 'flex h-11 w-11 items-center justify-center rounded-full text-base tabular-nums transition'
                          : 'flex h-9 w-9 items-center justify-center rounded-full text-sm tabular-nums transition',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--leaf)]/50',
                        isSelected
                          ? 'bg-[var(--leaf)] text-primary-foreground shadow-[0_4px_10px_-4px_var(--leaf)]'
                          : 'hover:bg-[color:color-mix(in_srgb,var(--leaf)_12%,transparent)] hover:text-[color:var(--leaf)]',
                        !isSelected &&
                          isToday &&
                          'font-medium text-[color:var(--leaf)] ring-1 ring-[color:var(--leaf)]/60',
                        !inMonth && !isSelected && 'opacity-35',
                        disabled && 'cursor-not-allowed opacity-25 hover:bg-transparent'
                      )}
                    >
                      {day.getDate()}
                    </button>
                  </div>
                );
              })}
          </div>
        ))}
      </div>

      <div className="mt-2 flex items-center justify-between border-t border-border/70 pt-2 text-sm">
        <button
          type="button"
          onClick={() => choose(today)}
          disabled={outOfRange(today)}
          className="rounded-sm px-2 py-1 text-ember transition hover:bg-ember/[0.07] disabled:opacity-40"
        >
          {t('datePicker.today')}
        </button>
        {clearable && value && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              close();
            }}
            className="rounded-sm px-2 py-1 opacity-70 transition hover:bg-secondary hover:opacity-100"
          >
            {t('datePicker.clear')}
          </button>
        )}
      </div>
    </>
  );

  return (
    <div className="relative min-w-0 flex-1">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        onClick={() => (open ? close() : openPicker())}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && !open) {
            event.preventDefault();
            openPicker();
          }
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className={cn(
          'flex h-11 items-center gap-2.5 text-start',
          clearable && value && 'pe-11',
          className
        )}
      >
        <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0 opacity-60" />
        {selected ? (
          <span className="truncate">{display}</span>
        ) : (
          <span className="truncate italic opacity-70">{t('datePicker.choose')}</span>
        )}
      </button>
      {clearable && value && (
        <button
          type="button"
          onClick={() => {
            onChange('');
            triggerRef.current?.focus();
          }}
          aria-label={t('common.clearDate')}
          title={t('common.clearDate')}
          className="absolute inset-y-0 end-0 flex w-11 items-center justify-center opacity-55 transition hover:text-ember hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      )}

      {open &&
        !sheet &&
        position &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={monthLabel}
            dir={rtl ? 'rtl' : 'ltr'}
            onKeyDown={onPopoverKey}
            style={{ top: position.top, left: position.left, width: POPOVER_WIDTH }}
            className={POPOVER_SHEET}
          >
            {calendar}
          </div>,
          document.body
        )}
      {sheet &&
        createPortal(
          <BottomSheet
            open={open}
            onClose={() => close()}
            title={t('datePicker.choose')}
            closeLabel={t('datePicker.done')}
          >
            <div
              ref={popoverRef}
              dir={rtl ? 'rtl' : 'ltr'}
              onKeyDown={onPopoverKey}
              className="mx-auto max-w-sm pb-[env(safe-area-inset-bottom)]"
            >
              {calendar}
            </div>
          </BottomSheet>,
          document.body
        )}
    </div>
  );
}
