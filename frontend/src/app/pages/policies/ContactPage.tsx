import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  ArrowUpRight,
  Check,
  Copy,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Truck,
  Undo2,
} from 'lucide-react';
import { usePublicSettings } from '@/app/queries/orders';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, WHATSAPP_NUMBER, WHATSAPP_URL } from '@/app/lib/site';
import { telHref, useContactEmail } from '@/app/lib/contact';
import { cn } from '@/app/lib/cn';
import Postmark from '@/app/components/Postmark';
import Reveal from '@/app/components/Reveal';
import PolicyLayout, { PaperSheet } from './PolicyLayout';
import { policyFacts } from './policyContent';
import { buttonClasses } from '@/app/components/ui/Button';

const phoneOf = (number: string) => (number ? `+${number.replace(/^\+/, '')}` : '');

/**
 * How to reach the shop. The shop sells letters, so its own note is written
 * like one: a cream sheet of writing paper with a greeting, a sign-off and a
 * Srinagar postmark, the quickest way to reach us under it, and the other ways
 * beside it. The details payment partners look for (the business, its
 * address, the grievance officer) follow, kept quiet at the end.
 */
export default function ContactPage() {
  const { t, i18n } = useTranslation();
  const settings = usePublicSettings().data;
  const contactEmail = useContactEmail();
  const facts = policyFacts(settings, {
    email: contactEmail,
    phone: phoneOf(WHATSAPP_NUMBER),
    location: t('site.location'),
  });
  usePageMeta({
    title: t('policies.title.contact'),
    description: t('policies.contactIntro'),
    path: '/contact',
  });

  // Away for a while: the letter says when replies resume instead of
  // promising one within a day.
  const backOn = settings?.awayUntil
    ? new Date(settings.awayUntil).toLocaleDateString(i18n.language === 'ur' ? 'ur-IN' : 'en-IN', {
        day: 'numeric',
        month: 'long',
        timeZone: 'Asia/Kolkata',
      })
    : null;

  // Quickest way first: WhatsApp when the shop has a number, otherwise email.
  const primary = WHATSAPP_NUMBER
    ? { href: WHATSAPP_URL, label: t('contact.whatsappCta'), external: true }
    : { href: `mailto:${facts.email}`, label: t('policies.contact.emailCta'), external: false };

  return (
    // The same handbook frame as the policy pages, so moving between them doesn't jump.
    <PolicyLayout title={t('contact.title')}>
      {/* No sheet round the whole page: the index cards, the letter and the
          details sheet each lie straight on the desk, one layer of paper
          deep. As wide as the policy pages' sheet, so the column lines up. */}
      <article className="lg:max-w-[calc(65ch+7rem)]">
        <QuickAnswers />

        <Reveal>
          {/* The letter: aged cream paper, deeper than the desk it rests
                on, with a dashed inner rule, resting at a slight angle
                (straight on hover), inked in brown in both themes. */}
          <div className="mt-2 max-w-xl -rotate-1 rounded-[2px] bg-[#ede0c4] p-2.5 text-[#3b2a18] shadow-[0_2px_4px_rgb(var(--shadow-ink)/calc(0.12*var(--shadow-k))),0_18px_40px_rgb(var(--shadow-ink)/calc(0.2*var(--shadow-k)))] transition duration-300 hover:rotate-0 motion-reduce:transition-none dark:shadow-[0_2px_4px_rgba(0,0,0,0.3),0_18px_40px_rgba(0,0,0,0.4)] sm:p-3">
            <div className="relative rounded-[2px] border border-dashed border-[#b8955a]/60 px-6 pb-7 pt-7 sm:px-9 sm:pb-8 sm:pt-8">
              <Postmark
                place={t('contact.postmarkCity')}
                className="absolute end-4 top-4 h-16 w-16 text-[#8b3a2a]/75 sm:end-5 sm:top-5 sm:h-[4.5rem] sm:w-[4.5rem]"
              />
              <p className="pe-20 text-2xl italic">{t('contact.greeting')}</p>
              <p className="mt-4 text-pretty text-lg leading-8">
                {backOn ? t('contact.subtitleAway', { date: backOn }) : t('contact.subtitle')}
              </p>
              <p className="mt-6 italic opacity-75">{t('contact.signoff')}</p>
              <p className="mt-0.5 text-xl">{t('contact.signature')}</p>
            </div>
          </div>

          <a
            href={primary.href}
            {...(primary.external ? { target: '_blank', rel: 'noreferrer' } : {})}
            className={buttonClasses({ className: 'mt-9' })}
          >
            {WHATSAPP_NUMBER ? (
              <MessageCircle aria-hidden="true" className="h-5 w-5" />
            ) : (
              <Mail aria-hidden="true" className="h-5 w-5" />
            )}
            {primary.label}
          </a>
        </Reveal>

        {/* The other ways and the shop's details, on the same framed sheet as
            the policy pages. */}
        <div className="mt-14">
          <PaperSheet stacked>
            <section aria-labelledby="contact-other-ways">
              <h2 id="contact-other-ways" className="text-2xl">
                {t('policies.contact.otherWays')}
              </h2>
              <ul className="mt-4 divide-y divide-border border-y border-border">
                <ContactRow
                  href={`mailto:${facts.email}`}
                  icon={<Mail className="h-5 w-5" />}
                  label={t('contact.email')}
                  detail={facts.email}
                  copy={facts.email}
                />
                {facts.phone && (
                  <ContactRow
                    href={telHref(facts.phone)}
                    icon={<Phone className="h-5 w-5" />}
                    label={t('policies.contact.phone')}
                    detail={<span dir="ltr">{facts.phone}</span>}
                    copy={facts.phone}
                  />
                )}
                <ContactRow
                  href={INSTAGRAM_URL}
                  icon={<Instagram className="h-5 w-5" />}
                  label={t('contact.instagram')}
                  detail={`@${INSTAGRAM_HANDLE}`}
                />
                <ContactRow
                  icon={<MapPin className="h-5 w-5" />}
                  label={t('contact.location')}
                  detail={t('site.location')}
                />
              </ul>
            </section>

            {/* Required details (payment partners and the e-commerce rules look
            for them), kept quiet at the end. */}
            <section className="mt-12 text-sm opacity-80" aria-labelledby="contact-shop">
              <h2 id="contact-shop" className="text-lg opacity-100">
                {t('policies.contact.business')}
              </h2>
              <p className="mt-2">{facts.businessName}</p>
              <p className="whitespace-pre-line">{facts.address}</p>
              <p className="mt-4">
                {t('policies.contact.grievance')}: {facts.grievanceOfficer || facts.businessName}
              </p>
              <p className="opacity-80">{t('policies.contact.grievanceHint')}</p>
            </section>
          </PaperSheet>
        </div>
      </article>
    </PolicyLayout>
  );
}

/**
 * The answers most messages ask for, one tap away before anyone writes:
 * where an order is, how to cancel or return, and when things arrive.
 */
function QuickAnswers() {
  const { t } = useTranslation();
  const links = [
    { href: '/account', icon: Package, key: 'track' },
    { href: '/refund-policy', icon: Undo2, key: 'returns' },
    { href: '/shipping-policy', icon: Truck, key: 'delivery' },
  ] as const;
  return (
    <section aria-labelledby="contact-quick" className="mb-12">
      <h2
        id="contact-quick"
        className="text-sm text-accent [font-variant-caps:all-small-caps] tracking-caps"
      >
        {t('contact.quick.title')}
      </h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-3">
        {links.map(({ href, icon: Icon, key }) => (
          <li key={key}>
            <Link
              to={href}
              className="group block h-full rounded-[2px] border border-border bg-card px-4 pb-3 pt-3.5 shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_8px_18px_-8px_rgb(var(--shadow-ink)/calc(0.18*var(--shadow-k)))] transition hover:-translate-y-0.5 hover:border-ember/50 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <span className="flex items-center gap-2.5">
                <Icon aria-hidden="true" className="h-[1.1rem] w-[1.1rem] shrink-0 text-accent" />
                <span className="transition group-hover:text-ember">
                  {t(`contact.quick.${key}`)}
                </span>
              </span>
              {/* An index card: a red rule under the heading, faint blue
                  lines for the writing, as on the policies' date-due slip. */}
              <span aria-hidden="true" className="mt-2.5 block h-px bg-ember/50" />
              <span className="block bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_calc(1.5rem-1px),color-mix(in_srgb,var(--lake)_22%,transparent)_calc(1.5rem-1px),color-mix(in_srgb,var(--lake)_22%,transparent)_1.5rem)] pt-0.5 text-sm leading-6 opacity-75">
                {t(`contact.quick.${key}Hint`)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ContactRow({
  href,
  icon,
  label,
  detail,
  copy,
}: {
  href?: string;
  icon: ReactNode;
  label: string;
  detail: ReactNode;
  /** Text a Copy button puts on the clipboard: mail links do nothing on a
   *  computer without an email app, so the address can be pasted instead. */
  copy?: string;
}) {
  const content = (
    <>
      <span className="shrink-0 text-accent">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm opacity-65">{label}</span>
        <span className="mt-0.5 block break-words text-base transition group-hover:text-ember sm:truncate sm:text-lg">
          {detail}
        </span>
      </span>
      {href && (
        <ArrowUpRight
          aria-hidden="true"
          className="h-5 w-5 shrink-0 opacity-40 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ember group-hover:opacity-100 rtl:-scale-x-100"
        />
      )}
    </>
  );

  return (
    <li className="flex items-center gap-2">
      {href ? (
        <a
          href={href}
          // Email and phone open their own apps, not an empty new tab.
          {...(href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
          className="group flex min-w-0 flex-1 items-center gap-4 px-1 py-4 sm:gap-5 sm:py-5"
        >
          {content}
        </a>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-4 px-1 py-4 sm:gap-5 sm:py-5">
          {content}
        </div>
      )}
      {copy && <CopyButton text={copy} label={label} />}
    </li>
  );
}

/** Copies a detail and says so; if the browser refuses, says to select it instead. */
function CopyButton({ text, label }: { text: string; label: string }) {
  const { t } = useTranslation();
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('failed');
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), 2500);
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={t('contact.copyLabel', { label })}
      className={cn(
        'inline-flex h-11 shrink-0 items-center gap-1.5 rounded-sm border px-3 text-sm transition',
        state === 'failed'
          ? 'border-destructive/40 text-destructive'
          : 'border-border hover:border-ember/60 hover:text-ember',
        state === 'copied' && 'border-[color:var(--leaf)]/60 text-[color:var(--leaf)]'
      )}
    >
      {state === 'copied' ? (
        <Check aria-hidden="true" className="h-4 w-4" />
      ) : (
        <Copy aria-hidden="true" className="h-4 w-4" />
      )}
      <span role="status">
        {state === 'copied'
          ? t('contact.copied')
          : state === 'failed'
            ? t('contact.copyFailed')
            : t('contact.copy')}
      </span>
    </button>
  );
}
