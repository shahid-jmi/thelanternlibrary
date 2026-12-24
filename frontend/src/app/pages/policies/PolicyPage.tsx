import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { usePublicSettings } from '@/app/queries/orders';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { CONTACT_EMAIL, WHATSAPP_NUMBER } from '@/app/lib/site';
import PageFrame from '@/app/components/PageFrame';
import Loader from '@/app/components/Loader';
import StatusMessage from '@/app/components/StatusMessage';
import DeliveryFactsCard from '@/app/components/DeliveryFactsCard';
import ContactText from './ContactText';
import RefundFactsCard from './RefundFactsCard';
import PolicyLayout, { PaperSheet } from './PolicyLayout';
import {
  CONTENTS_LABEL,
  policiesUpdated,
  POLICY_PATHS,
  buildPolicies,
  policyFacts,
  sectionAnchor,
  type PolicyKey,
} from './policyContent';

/** Only long enough policies get a contents list. */
const CONTENTS_MIN_SECTIONS = 3;

/** Policies that open with a summary card in place of their intro line. */
const HAS_FACTS_CARD: PolicyKey[] = ['shipping', 'refunds'];

/** Policies with a translated summary of their main points, shown in Urdu. */
const HAS_URDU_SUMMARY: PolicyKey[] = ['terms', 'privacy'];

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
    <PolicyLayout
      title={title}
      meta={t('policies.updated', { date: policiesUpdated(settings?.policiesChangedAt) })}
      contents={
        content.sections.length >= CONTENTS_MIN_SECTIONS
          ? content.sections.map((section) => ({
              id: sectionAnchor(section),
              heading: section.heading,
            }))
          : undefined
      }
    >
      <article>
        {i18n.language === 'ur' && (
          <p className="mb-6 rounded-sm border border-border bg-card/60 p-3 text-sm">
            {t('policies.englishOnly')}
          </p>
        )}

        {/* Terms and privacy have no settings card, so Urdu readers get their
            main points here, translated; the English text stays binding. */}
        {i18n.language === 'ur' && HAS_URDU_SUMMARY.includes(policy) && (
          <section
            aria-labelledby="policy-summary"
            className="mb-10 rounded-sm border border-border bg-card p-5 sm:p-6"
          >
            <h2 id="policy-summary" className="text-lg">
              {t('policies.summaryTitle')}
            </h2>
            <ul className="mt-3 list-disc space-y-1.5 ps-5 leading-7 marker:text-accent">
              {(t(`policies.summary.${policy}`, { returnObjects: true }) as string[]).map(
                (point) => (
                  <li key={point}>{point}</li>
                )
              )}
            </ul>
          </section>
        )}

        {/* Shipping and refunds: the key facts at a glance, before the full
            text (which then needs no intro). */}
        {policy === 'shipping' && settings && (
          <div className="mb-10">
            <DeliveryFactsCard settings={settings} />
          </div>
        )}
        {policy === 'refunds' && settings && (
          <div className="mb-10">
            <RefundFactsCard settings={settings} />
          </div>
        )}

        {/* The full text on a sheet of the shop's paper. It is English and
            binding, so it reads left to right even in Urdu. */}
        <PaperSheet lang="en" dir="ltr" className="text-start leading-7">
          <div className="max-w-[65ch] space-y-10">
            {/* The opening line, with an ember drop cap like a printed chapter. */}
            {!HAS_FACTS_CARD.includes(policy) && (
              <p className="text-lg opacity-90 first-letter:float-left first-letter:me-2 first-letter:mt-1 first-letter:text-6xl first-letter:leading-[0.8] first-letter:text-ember">
                {linked(content.intro)}
              </p>
            )}

            {/* Contents, set like a book's contents page: each heading, a dotted
                leader, and its section number. On wide screens the sidebar
                lists them instead. */}
            {content.sections.length >= CONTENTS_MIN_SECTIONS && (
              <nav aria-label={CONTENTS_LABEL} className="border-y border-border/70 py-5 lg:hidden">
                <p className="text-sm text-accent [font-variant-caps:all-small-caps] tracking-wider">
                  {CONTENTS_LABEL}
                </p>
                <ol className="mt-3 space-y-1.5">
                  {content.sections.map((section, index) => (
                    <li key={section.heading}>
                      <Link
                        to={{ hash: sectionAnchor(section) }}
                        className="group flex items-baseline gap-3"
                      >
                        <span className="transition group-hover:text-ember">{section.heading}</span>
                        <span
                          aria-hidden="true"
                          className="min-w-6 flex-1 border-b border-dotted border-border transition group-hover:border-ember/50"
                        />
                        <span className="text-sm tabular-nums text-accent">{index + 1}</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </nav>
            )}

            {content.sections.map((section, index) => (
              <section
                key={section.heading}
                id={sectionAnchor(section)}
                className="scroll-mt-[calc(var(--header-h,8rem)+2rem)] border-t border-border/60 pt-10 first:border-t-0 first:pt-0"
              >
                <h2 className="mb-3 flex items-baseline gap-3 text-2xl">
                  <span className="text-base italic tabular-nums text-accent">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  {section.heading}
                </h2>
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
        </PaperSheet>
      </article>
    </PolicyLayout>
  );
}
