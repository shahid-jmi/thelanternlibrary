import { useTranslation } from 'react-i18next';
import { usePublicSettings } from '@/app/queries/orders';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { CONTACT_EMAIL, WHATSAPP_NUMBER } from '@/app/lib/site';
import PageFrame from '@/app/components/PageFrame';
import Loader from '@/app/components/Loader';
import StatusMessage from '@/app/components/StatusMessage';
import DeliveryFactsCard from '@/app/components/DeliveryFactsCard';
import ContactText from './ContactText';
import PolicyNav from './PolicyNav';
import {
  POLICIES_UPDATED,
  POLICY_PATHS,
  buildPolicies,
  policyFacts,
  type PolicyKey,
} from './policyContent';

const phoneOf = (number: string) => (number ? `+${number.replace(/^\+/, '')}` : '');

/** One policy page (terms, privacy, refunds, shipping), filled in from the store settings. */
export default function PolicyPage({ policy }: { policy: PolicyKey }) {
  const { t, i18n } = useTranslation();
  const settingsQuery = usePublicSettings();
  const facts = policyFacts(settingsQuery.data, {
    email: CONTACT_EMAIL,
    phone: phoneOf(WHATSAPP_NUMBER),
    location: t('site.location'),
  });
  const content = buildPolicies(facts)[policy];
  const title = t(`policies.title.${policy}`);

  usePageMeta({
    title,
    description: content.intro,
    path: `/${POLICY_PATHS[policy]}`,
  });

  const linked = (text: string) => (
    <ContactText text={text} email={facts.email} phone={facts.phone} />
  );

  // The text quotes the shop's own times, charges and rules; until they load
  // (or if they can't) show nothing rather than built-in guesses.
  if (settingsQuery.isPending) {
    return (
      <PageFrame loading>
        <Loader />
      </PageFrame>
    );
  }
  if (settingsQuery.isError) {
    return (
      <PageFrame>
        <StatusMessage tone="error">
          {t('policies.loadError')}{' '}
          <button type="button" className="underline" onClick={() => void settingsQuery.refetch()}>
            {t('policies.tryAgain')}
          </button>
        </StatusMessage>
      </PageFrame>
    );
  }
  const settings = settingsQuery.data;

  return (
    <PageFrame>
      <article className="mx-auto max-w-[65ch]">
        <h1 className="text-3xl tracking-snug sm:text-5xl">{title}</h1>
        <p className="mt-2 text-sm opacity-65">
          {t('policies.updated', { date: POLICIES_UPDATED })}
        </p>
        <div className="mt-6">
          <PolicyNav />
        </div>
        {i18n.language === 'ur' && (
          <p className="mb-6 rounded-sm border border-border bg-card/60 p-3 text-sm">
            {t('policies.englishOnly')}
          </p>
        )}

        {/* Shipping: the key facts at a glance, before the full text. */}
        {policy === 'shipping' && settings && (
          <div className="mb-10">
            <DeliveryFactsCard settings={settings} />
          </div>
        )}

        {/* The binding text is English, so it reads left to right even in Urdu. */}
        <div lang="en" dir="ltr" className="space-y-8 text-start leading-7">
          {policy !== 'shipping' && <p className="text-lg opacity-85">{linked(content.intro)}</p>}
          {content.sections.map((section) => (
            <section key={section.heading} id={section.id} className="scroll-mt-24">
              <h2 className="mb-2 text-xl">{section.heading}</h2>
              {section.paragraphs?.map((paragraph) => (
                <p key={paragraph} className="mb-3 opacity-85">
                  {linked(paragraph)}
                </p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="mb-3 list-disc space-y-1.5 ps-5 opacity-85 marker:text-accent">
                  {section.bullets.map((bullet) => (
                    <li key={bullet}>{linked(bullet)}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </article>
    </PageFrame>
  );
}
