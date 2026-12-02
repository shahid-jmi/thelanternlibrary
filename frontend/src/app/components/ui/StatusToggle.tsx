import type { ReactNode } from 'react';
import Badge, { type BadgeTone } from '@/app/components/ui/Badge';

/**
 * A status pill that flips the value when clicked (available / featured).
 * Looks like the read-only Badge, with a hover ring to show it's clickable.
 */
export default function StatusToggle({
  on,
  onTone = 'success',
  onClick,
  title,
  children,
}: {
  on: boolean;
  onTone?: BadgeTone;
  onClick: () => void;
  /** Tooltip, e.g. "Click to mark unavailable". */
  title?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={on}
      className="rounded-full transition hover:ring-2 hover:ring-ember/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/50"
    >
      <Badge tone={on ? onTone : 'muted'}>{children}</Badge>
    </button>
  );
}
