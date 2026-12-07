import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Instagram, Mail, MapPin, MessageCircle, Phone, ShieldCheck } from 'lucide-react';
import { usePublicSettings } from '@/app/queries/orders';
import { usePageMeta } from '@/app/lib/usePageMeta';
import {
  CONTACT_EMAIL,
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
  WHATSAPP_NUMBER,
  WHATSAPP_URL,
} from '@/app/lib/site';
import PageFrame from '@/app/components/PageFrame';
import { Eyebrow } from '@/app/components/ui';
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

  return (
    <PageFrame>
      <div className="mx-auto max-w-3xl">
        <Eyebrow className="mb-2">{t('policies.eyebrow')}</Eyebrow>
        <h1 className="text-3xl tracking-snug sm:text-5xl">{t('policies.title.contact')}</h1>
        <p className="mt-3 max-w-xl italic leading-7 opacity-80">{t('policies.contactIntro')}</p>
        <div className="mt-6">
          <PolicyNav />
        </div>

        <dl className="grid gap-4 sm:grid-cols-2">
          <ContactItem icon={MapPin} label={t('policies.contact.business')}>
            <span className="block">{facts.businessName}</span>
            <span className="block whitespace-pre-line opacity-80">{facts.address}</span>
          </ContactItem>
          <ContactItem icon={Mail} label={t('policies.contact.email')}>
            <a href={`mailto:${facts.email}`} className="break-all text-ember hover:opacity-80">
              {facts.email}
            </a>
          </ContactItem>
          {facts.phone && (
            <ContactItem icon={Phone} label={t('policies.contact.phone')}>
              <a
                href={`tel:${facts.phone.replace(/\s/g, '')}`}
                className="text-ember hover:opacity-80"
              >
                <span dir="ltr">{facts.phone}</span>
              </a>
            </ContactItem>
          )}
          {WHATSAPP_NUMBER && (
            <ContactItem icon={MessageCircle} label={t('contact.whatsapp')}>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noreferrer"
                className="text-ember hover:opacity-80"
              >
                {t('policies.contact.whatsappCta')}
              </a>
            </ContactItem>
          )}
          <ContactItem icon={Instagram} label="Instagram">
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noreferrer"
              className="text-ember hover:opacity-80"
            >
              @{INSTAGRAM_HANDLE}
            </a>
          </ContactItem>
          <ContactItem icon={ShieldCheck} label={t('policies.contact.grievance')}>
            <span className="block">{facts.grievanceOfficer || facts.businessName}</span>
            <span className="block text-sm opacity-75">{t('policies.contact.grievanceHint')}</span>
          </ContactItem>
        </dl>

        <p className="mt-8 text-sm opacity-70">{t('policies.contact.replyTime')}</p>
      </div>
    </PageFrame>
  );
}

function ContactItem({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Mail;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-3 rounded-sm border border-border bg-card p-4">
      <Icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-accent" strokeWidth={1.5} />
      <div className="min-w-0">
        <dt className="text-xs uppercase tracking-label opacity-60">{label}</dt>
        <dd className="mt-1">{children}</dd>
      </div>
    </div>
  );
}
