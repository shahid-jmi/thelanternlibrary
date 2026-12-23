import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/app/lib/cn';

export type ButtonVariant = 'primary' | 'ember' | 'outline' | 'destructive-outline' | 'ghost';
export type ButtonSize = 'sm' | 'md';

const base =
  'press inline-flex shrink-0 items-center justify-center gap-2 rounded-sm text-sm transition disabled:cursor-not-allowed disabled:opacity-60';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-primary-foreground hover:opacity-90',
  /** The main action of a form or page: save, pay, place order. */
  ember:
    'bg-ember text-ember-foreground shadow-[0_8px_18px_-10px_var(--ember)] hover:brightness-110',
  outline: 'border border-border hover:border-ember/60 hover:bg-ember/5 hover:text-ember',
  'destructive-outline':
    'border border-destructive/35 text-destructive hover:border-destructive/70 hover:bg-destructive/10',
  ghost: 'hover:bg-secondary',
};

const sizes: Record<ButtonSize, string> = {
  /** 44px tall on phones (the smallest comfortable tap); compact from 640px up. */
  sm: 'h-[44px] px-3 sm:h-9',
  md: 'h-10 px-5',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner before the label and disables the button. */
  loading?: boolean;
}

/**
 * Shared button for the admin panels and public pages. Extend `variants`/`sizes` here rather than
 * writing a new one-off className at the call site.
 */
const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading = false, disabled, className, children, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      className={cn(base, variants[variant], sizes[size], className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
});

export default Button;
