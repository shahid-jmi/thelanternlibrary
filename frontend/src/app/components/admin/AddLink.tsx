import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Plus, type LucideIcon } from 'lucide-react';

/** A list panel's "New book / New coupon…" link, beside the panel's hint. */
export default function AddLink({
  to,
  icon: Icon = Plus,
  children,
}: {
  to: string;
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      className="inline-flex h-11 items-center justify-center gap-2 rounded-sm bg-primary px-5 text-sm text-primary-foreground transition hover:opacity-90 sm:h-10"
    >
      <Icon className="h-4 w-4" />
      {children}
    </Link>
  );
}
