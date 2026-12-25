import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/app/lib/cn';

/**
 * A centred dialog over a dimmed page: confirmations and the admin's small
 * forms. Escape closes it through `onClose`; leave `onClose` out while the
 * dialog must stay open (a save in flight). `className` sizes the panel
 * (`max-w-sm`, `max-w-md`…).
 */
export default function Modal({
  label,
  labelledBy,
  onClose,
  className,
  children,
}: {
  /** The dialog's accessible name, when no heading inside it has an id. */
  label?: string;
  /** The id of the heading that names the dialog. */
  labelledBy?: string;
  onClose?: () => void;
  className?: string;
  children: ReactNode;
}) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current?.();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div
        className={cn(
          'w-full rounded-sm border border-border bg-popover p-6 text-popover-foreground',
          className
        )}
      >
        {children}
      </div>
    </div>
  );
}
