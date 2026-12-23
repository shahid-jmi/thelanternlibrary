import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import AutumnLeaf from '@/app/components/AutumnLeaf';
import PageFrame from '@/app/components/PageFrame';
import { Logo } from '@/app/components/Logo';
import { BotanicalCorner } from '@/app/components/Botanicals';
import { usePageMeta } from '@/app/lib/usePageMeta';

export interface AuthPanelContent {
  eyebrow: string;
  title: string;
  points: { icon: LucideIcon; text: string }[];
  note: string;
}

/**
 * Split card used by every sign-in style page (customer and admin). On
 * desktop: a dark welcome panel — the shop logo, botanical sprigs, a heading
 * and a few points — beside the form. On small screens only the form shows,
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
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-md border border-border shadow-[0_2px_4px_rgba(46,26,8,0.06),0_20px_44px_rgba(46,26,8,0.12)] lg:grid-cols-[1fr_1.1fr]">
        {/* Welcome panel (desktop) */}
        <aside className="dark relative hidden flex-col overflow-hidden bg-background p-10 text-foreground lg:flex">
          <BotanicalCorner className="pointer-events-none absolute -bottom-6 -left-4 h-40 w-40 text-accent opacity-25" />
          <BotanicalCorner
            flip
            className="pointer-events-none absolute -right-4 -top-6 h-40 w-40 rotate-180 text-accent opacity-25"
          />
          <div className="relative flex flex-1 flex-col">
            {/* Masked logo: takes the panel's cream foreground in this dark panel. */}
            <Logo variant="mark" />
            <p className="mt-8 text-[11px] uppercase tracking-[0.22em] text-accent">
              {panel.eyebrow}
            </p>
            <h2 className="mt-3 text-3xl italic leading-snug">{panel.title}</h2>
            <ul className="mt-8 space-y-4">
              {panel.points.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-3 leading-7 opacity-85">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-accent/40 text-accent">
                    <Icon className="h-4 w-4" strokeWidth={1.5} />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
            <p className="mt-auto border-t border-border pt-6 text-sm italic opacity-70">
              {panel.note}
            </p>
          </div>
        </aside>

        {/* Form panel, framed like a letterpress invitation (the Chai Khana
            card): an inner hairline rule with botanical sprigs in the corners.
            Small screens, where the welcome panel is hidden, also get a
            rule with a Chinar leaf under the heading. */}
        <div className="flex flex-col bg-card p-2.5 lg:p-3">
          <div className="relative flex flex-1 flex-col border border-accent/50 px-5 pb-9 pt-8 sm:px-10 lg:px-12 lg:py-10">
            <BotanicalCorner className="pointer-events-none absolute -left-2 -top-2 h-20 w-20 rotate-90 text-accent opacity-35" />
            <BotanicalCorner
              flip
              className="pointer-events-none absolute -right-2 -top-2 h-20 w-20 -rotate-90 text-accent opacity-35"
            />
            <BotanicalCorner className="pointer-events-none absolute -bottom-2 -left-2 h-16 w-16 text-accent opacity-25" />
            <BotanicalCorner
              flip
              className="pointer-events-none absolute -bottom-2 -right-2 h-16 w-16 text-accent opacity-25"
            />

            <div className="relative flex flex-1 flex-col">
              <Logo variant="mark" className="mx-auto mb-6 h-20! lg:hidden" />
              <div className="flex items-center justify-center gap-3 lg:justify-start">
                <AutumnLeaf className="leaf-shadow hidden h-11 w-11 -rotate-[24deg] lg:block" />
                <h1 className="text-center text-3xl tracking-[0.03em] lg:text-start">{title}</h1>
              </div>
              {subtitle && (
                <p className="mt-2 text-center text-sm italic opacity-70 lg:text-start">
                  {subtitle}
                </p>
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
