import type { ReactNode } from 'react';
import AutumnLeaf from '@/app/components/AutumnLeaf';
import PageFrame from '@/app/components/PageFrame';
import { Logo } from '@/app/components/Logo';
import { BotanicalCorner } from '@/app/components/Botanicals';
import SprigFrame from '@/app/components/SprigFrame';
import { usePageMeta } from '@/app/lib/usePageMeta';

export interface AuthPanelContent {
  title: string;
  points: string[];
  /** A closing line under the points (the staff pages use it). */
  note?: string;
}

/**
 * Split card used by every sign-in style page (customer and admin). On
 * desktop: a dark welcome panel — the shop logo, a heading and a few plain
 * points — beside the form. On small screens only the form shows,
 * framed like the Chai Khana invitation card, with the logo above it.
 */
export default function AuthSplitFrame({
  panel,
  title,
  subtitle,
  children,
  footer,
}: {
  panel: AuthPanelContent;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  usePageMeta({ title, noindex: true });
  return (
    <PageFrame compact>
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-md border border-border shadow-[0_2px_4px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_20px_44px_rgb(var(--shadow-ink)/calc(0.12*var(--shadow-k)))] lg:grid-cols-[1fr_1.1fr]">
        {/* Welcome panel (desktop) */}
        <aside className="dark relative hidden flex-col overflow-hidden bg-background p-12 text-foreground lg:flex xl:p-14">
          {/* The same sprig-cornered frame as the form beside it, in the
              dark panel's own gold, so the two halves read as one card. */}
          <SprigFrame />
          {/* Set like an invitation: the logo, heading and list centred in
              the frame, clear of the corner sprigs; the note at the foot. */}
          <div className="relative flex flex-1 flex-col">
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              {/* Masked logo: takes the panel's cream foreground in this dark panel. */}
              <Logo variant="mark" />
              <h2 className="mt-8 text-balance text-3xl leading-snug">{panel.title}</h2>
              <div aria-hidden="true" className="mt-5 flex w-40 items-center gap-2">
                <span className="h-px flex-1 bg-gradient-to-r from-transparent to-accent/70" />
                <span className="h-1.5 w-1.5 rotate-45 border border-accent/80" />
                <span className="h-px flex-1 bg-gradient-to-l from-transparent to-accent/70" />
              </div>
              <ul className="mt-6 space-y-3 text-start">
                {panel.points.map((text) => (
                  <li key={text} className="flex items-start gap-3 leading-7 opacity-85">
                    <span
                      aria-hidden="true"
                      className="mt-3 h-1.5 w-1.5 shrink-0 rotate-45 bg-accent"
                    />
                    {text}
                  </li>
                ))}
              </ul>
            </div>
            {panel.note && (
              <p className="mt-8 border-t border-border pt-6 text-center text-sm opacity-70">
                {panel.note}
              </p>
            )}
          </div>
        </aside>

        {/* Form panel, framed like a letterpress invitation (the Chai Khana
            card): an inner hairline rule with botanical sprigs in its four corners.
            Small screens, where the welcome panel is hidden, also get a
            rule with a Chinar leaf under the heading. */}
        <div className="flex flex-col bg-card p-2.5 lg:p-3">
          <div className="relative flex flex-1 flex-col border border-accent/50 px-5 pb-9 pt-8 sm:px-10 lg:px-12 lg:py-10">
            <BotanicalCorner className="pointer-events-none absolute -left-2 -top-2 h-20 w-20 rotate-90 text-accent opacity-35" />
            <BotanicalCorner
              flip
              className="pointer-events-none absolute -right-2 -top-2 h-20 w-20 -rotate-90 text-accent opacity-35"
            />
            <BotanicalCorner
              flip
              className="pointer-events-none absolute -bottom-2 -left-2 h-20 w-20 rotate-90 text-accent opacity-35"
            />
            <BotanicalCorner className="pointer-events-none absolute -bottom-2 -right-2 h-20 w-20 -rotate-90 text-accent opacity-35" />

            <div className="relative flex flex-1 flex-col">
              <Logo variant="mark" className="mx-auto mb-6 h-20! lg:hidden" />
              <div className="flex items-center justify-center gap-3 lg:justify-start">
                <AutumnLeaf className="leaf-shadow hidden h-11 w-11 -rotate-[24deg] lg:block" />
                <h1 className="text-center text-3xl lg:text-start">{title}</h1>
              </div>
              {subtitle && (
                <p className="mt-2 text-center text-sm opacity-70 lg:text-start">{subtitle}</p>
              )}
              <div
                className="mt-6 flex items-center justify-center gap-3 lg:hidden"
                aria-hidden="true"
              >
                <span className="h-px w-12 bg-accent/50" />
                <AutumnLeaf className="leaf-shadow h-7 w-7 -rotate-[18deg]" />
                <span className="h-px w-12 bg-accent/50" />
              </div>
              <div className="mt-7">{children}</div>
              {footer && (
                <div className="mt-8 border-t border-border pt-5 text-center text-sm opacity-80">
                  {footer}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </PageFrame>
  );
}
