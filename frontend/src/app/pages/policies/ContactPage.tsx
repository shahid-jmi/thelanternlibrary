import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Mail, MessageCircle } from 'lucide-react';
import { usePublicSettings } from '@/app/queries/orders';
import { usePageMeta } from '@/app/lib/usePageMeta';
import {
  CONTACT_EMAIL,
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
  WHATSAPP_NUMBER,
  WHATSAPP_URL,
} from '@/app/lib/site';
import { telHref } from '@/app/lib/contact';
import PageFrame from '@/app/components/PageFrame';
import PolicyNav from './PolicyNav';
import { policyFacts } from './policyContent';

const phoneOf = (number: string) => (number ? `+${number.replace(/^\+/, '')}` : '');

/** Who runs the shop and how to reach them; payment partners check for this page. */
export default function ContactPage() {
  const { t } = useTranslation();
  const facts = policyFacts(usePublicSettings().data, {
    email: CONTACT_EMAIL,
    phone: phoneOf(WHATSAPP_NUMBER),
    location: t('site.location'),
  });
  usePageMeta({
    title: t('policies.title.contact'),
    description: t('policies.contactIntro'),
    path: '/contact',
  });

  // Quickest way first: WhatsApp when the shop has a number, otherwise email.
  const primary = WHATSAPP_NUMBER
    ? { href: WHATSAPP_URL, label: t('policies.contact.whatsappCta'), external: true }
    : { href: `mailto:${facts.email}`, label: t('policies.contact.emailCta'), external: false };
  const linkClass =
    'text-ember underline decoration-ember/30 underline-offset-4 hover:decoration-ember';

  return (
    <PageFrame>
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl tracking-snug sm:text-5xl">{t('policies.title.contact')}</h1>
        <p className="mt-3 max-w-xl leading-7 opacity-80">{t('policies.contactIntro')}</p>
        <div className="mt-6">
          <PolicyNav />
        </div>

        <a
          href={primary.href}
          {...(primary.external ? { target: '_blank', rel: 'noreferrer' } : {})}
          className="inline-flex items-center gap-2 rounded-sm bg-ember px-8 py-4 text-lg text-ember-foreground transition hover:brightness-110"
        >
          {WHATSAPP_NUMBER ? (
            <MessageCircle aria-hidden="true" className="h-5 w-5" />
          ) : (
            <Mail aria-hidden="true" className="h-5 w-5" />
          )}
          {primary.label}
        </a>
        <p className="mt-3 text-sm opacity-75">{t('policies.contact.replyTime')}</p>

        <h2 className="mt-12 text-2xl">{t('policies.contact.otherWays')}</h2>
        <dl className="mt-4 divide-y divide-border border-y border-border">
          <ContactRow label={t('policies.contact.email')}>
            <a href={`mailto:${facts.email}`} className={`break-all ${linkClass}`}>
              {facts.email}
            </a>
          </ContactRow>
          {facts.phone && (
            <ContactRow label={t('policies.contact.phone')}>
              <a href={telHref(facts.phone)} className={linkClass}>
                <span dir="ltr">{facts.phone}</span>
              </a>
            </ContactRow>
          )}
          <ContactRow label="Instagram">
            <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer" className={linkClass}>
              @{INSTAGRAM_HANDLE}
            </a>
          </ContactRow>
        </dl>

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
      </div>
    </PageFrame>
  );
}

function ContactRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3">
      <dt className="opacity-70">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}
