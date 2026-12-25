import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/app/lib/cn';

export type ButtonVariant =
  'primary' | 'ember' | 'ember-outline' | 'outline' | 'destructive-outline' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'page' | 'hero';

const base =
  'press inline-flex shrink-0 items-center justify-center gap-2 rounded-sm transition disabled:cursor-not-allowed disabled:opacity-60';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-primary-foreground hover:opacity-90',
  /** The main action of a form or page: save, pay, place order. */
  ember:
    'bg-ember text-ember-foreground shadow-[0_8px_18px_-10px_var(--ember)] hover:brightness-110',
  /** The second choice beside an ember button: the same size, outlined in ember. */
  'ember-outline': 'border border-ember/70 text-ember hover:border-ember hover:bg-ember/[0.06]',
  outline: 'border border-border hover:border-ember/60 hover:bg-ember/5 hover:text-ember',
  'destructive-outline':
    'border border-destructive/35 text-destructive hover:border-destructive/70 hover:bg-destructive/10',
  ghost: 'hover:bg-secondary',
};

const sizes: Record<ButtonSize, string> = {
  /** 44px tall on phones (the smallest comfortable tap); compact from 640px up. */
  sm: 'h-[44px] px-3 text-sm sm:h-9',
  md: 'h-10 px-5 text-sm',
  /**
   * The public pages' calls to action (404, empty cart, Contact, Chai Khana,
   * newsletter…): one height and type size everywhere, lifting a touch on hover.
   */
  page: 'h-12 px-7 text-base hover:-translate-y-px motion-reduce:hover:translate-y-0',
  /** The homepage hero and the About page's closing invitation: a size up. */
  hero: 'h-14 px-10 text-lg hover:-translate-y-px motion-reduce:hover:translate-y-0',
};

/**
 * The same classes for a link that looks like a button (most calls to action
 * go to another page), so links and buttons can't drift apart.
 */
export function buttonClasses({
  variant = 'ember',
  size = 'page',
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return cn(base, variants[variant], sizes[size], className);
}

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
      className={buttonClasses({ variant, size, className })}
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
