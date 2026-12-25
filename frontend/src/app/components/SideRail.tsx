import { useEffect, useRef, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { PanelLeftOpen, X, type LucideIcon } from 'lucide-react';
import { cn } from '@/app/lib/cn';
import { lockPageScroll } from '@/app/lib/scrollLock';

// Small-screen navigation shared by the admin dashboard and the customer
// account page: a slim column of icons that is always visible, plus a panel
// that slides over the page with the full sidebar (names, counts, account
// actions) when the rail's top button is pressed. Desktop shows the normal
// sidebar instead, so everything here is lg:hidden.

const itemClass =
  'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-md transition';

/**
 * The rail itself. Where it sits is the caller's choice (`className`): fixed
 * to the screen edge, or sticky inside the page when a footer follows.
 */
export function SideRail({
  label,
  expandLabel,
  expanded,
  onExpand,
  attention = false,
  className,
  children,
  footer,
}: {
  label: string;
  expandLabel: string;
  expanded: boolean;
  onExpand: () => void;
  /** Shows a dot on the expand button: some section has something waiting. */
  attention?: boolean;
  className?: string;
  children: ReactNode;
  /** Pinned to the bottom (account actions). */
  footer?: ReactNode;
}) {
  return (
    <nav
      aria-label={label}
      className={cn(
        'no-scrollbar z-30 flex w-14 flex-col items-center overflow-y-auto border-e border-border bg-card/95 py-2 shadow-[1px_0_12px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k)))] backdrop-blur-md lg:hidden',
        className
      )}
    >
      <button
        type="button"
        onClick={onExpand}
        aria-label={expandLabel}
        title={expandLabel}
        aria-haspopup="dialog"
        aria-expanded={expanded}
        className={cn(itemClass, 'border border-border hover:bg-secondary')}
      >
        {/* Not a hamburger, so it isn't confused with the site menu in the
            header. Mirrored in Urdu, where the rail is on the right. */}
        <PanelLeftOpen className="h-[18px] w-[18px] rtl:-scale-x-100" />
        {attention && (
          <span
            aria-hidden="true"
            className="absolute -end-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-ember ring-2 ring-card"
          />
        )}
      </button>
      {children}
      {footer && (
        <div className="mt-auto flex flex-col items-center gap-1 border-t border-border pt-2">
          {footer}
        </div>
      )}
    </nav>
  );
}

/** A small coloured dot that separates groups of rail items. */
export function RailDivider({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn('my-2.5 h-1 w-1 rounded-full', className)} />;
}

/**
 * One rail icon: a link (`to`) or a button (`onClick`). The name is the
 * accessible label and the tooltip, since only the icon shows.
 */
export function RailItem({
  icon: Icon,
  label,
  to,
  onClick,
  active = false,
  activeClass = 'bg-primary text-primary-foreground shadow-[inset_3px_0_0_var(--ember)] rtl:shadow-[inset_-3px_0_0_var(--ember)]',
  toneClass,
  dot,
  destructive = false,
}: {
  icon: LucideIcon;
  label: string;
  to?: string;
  onClick?: () => void;
  active?: boolean;
  activeClass?: string;
  /** Icon colour when not active (the section's group colour). */
  toneClass?: string;
  /** A count marker: "urgent" is red, "info" ember. */
  dot?: 'urgent' | 'info' | null;
  destructive?: boolean;
}) {
  const className = cn(
    itemClass,
    active
      ? activeClass
      : destructive
        ? 'text-destructive opacity-80 hover:bg-destructive/10 hover:opacity-100'
        : cn('hover:bg-secondary', toneClass ?? 'opacity-80 hover:opacity-100')
  );
  const content = (
    <>
      <Icon className="h-[18px] w-[18px]" />
      {dot && (
        <span
          aria-hidden="true"
          className={cn(
            'absolute end-1.5 top-1.5 h-2 w-2 rounded-full ring-2 ring-card',
            dot === 'urgent' ? 'bg-destructive' : 'bg-ember'
          )}
        />
      )}
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        aria-label={label}
        title={label}
        aria-current={active ? 'page' : undefined}
        className={className}
      >
        {content}
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-current={active ? 'page' : undefined}
      className={className}
    >
      {content}
    </button>
  );
}

/**
 * The full sidebar for small screens, sliding over the page from under the
 * header. Its close button sits where the rail's expand button is, so it reads
 * as the rail opening. Closes on Escape, a tap outside, or when the page or
 * section (query string) changes.
 */
export function SideDrawer({
  open,
  onClose,
  label,
  closeLabel,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  closeLabel: string;
  children: ReactNode;
}) {
  const { pathname, search } = useLocation();
  const rootRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => onCloseRef.current(), [pathname, search]);

  // Keep the closed drawer out of the tab order. (React 18 has no `inert` prop.)
  useEffect(() => {
    rootRef.current?.toggleAttribute('inert', !open);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
    };
    const unlockScroll = lockPageScroll();
    document.addEventListener('keydown', onKey);
    return () => {
      unlockScroll();
      document.removeEventListener('keydown', onKey);
      returnFocusRef.current?.focus?.();
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className={cn(
        'fixed inset-x-0 bottom-0 top-[var(--header-h,4rem)] z-30 lg:hidden',
        !open && 'pointer-events-none invisible'
      )}
      aria-hidden={!open}
    >
      <div
        className={cn(
          'absolute inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity duration-300',
          open ? 'opacity-100' : 'opacity-0'
        )}
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={cn(
          'absolute inset-y-0 start-0 flex w-[min(18rem,85vw)] flex-col overflow-y-auto border-e border-border bg-card px-3 pb-3 pt-2 shadow-2xl transition-transform duration-300 ease-out',
          open ? 'translate-x-0' : 'ltr:-translate-x-full rtl:translate-x-full'
        )}
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="-ms-1 mb-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border transition hover:bg-secondary"
        >
          <X className="h-4 w-4" />
        </button>
        {children}
      </aside>
    </div>
  );
}
