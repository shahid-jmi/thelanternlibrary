import { Link } from 'react-router';
import { cn } from '@/app/lib/cn';
import { useTranslation } from 'react-i18next';
import { usePublicSettings } from '@/app/queries/orders';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { WHATSAPP_NUMBER } from '@/app/lib/site';
import { useContactEmail } from '@/app/lib/contact';
import PageFrame from '@/app/components/PageFrame';
import Loader from '@/app/components/Loader';
import StatusMessage from '@/app/components/StatusMessage';
import DeliveryFactsCard from '@/app/components/DeliveryFactsCard';
import ContactText from './ContactText';
import RefundFactsCard from './RefundFactsCard';
import PolicyLayout, { PaperSheet, TapedNote } from './PolicyLayout';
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

const SMALL_CAPS = '[font-variant-caps:all-small-caps] tracking-caps';

/** Section numbers as a printed book sets them: I, II, III… */
function toRoman(value: number): string {
  const numerals: [number, string][] = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rest = value;
  let out = '';
  for (const [amount, numeral] of numerals) {
    while (rest >= amount) {
      out += numeral;
      rest -= amount;
    }
  }
  return out;
}

/** The site's diamond ornament, small, between sections as a printer's flourish. */
function Ornament({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('flex items-center justify-center gap-2.5', className)}>
      <span className="h-px w-10 bg-gradient-to-l from-gold/60 to-transparent" />
      <span className="h-1 w-1 rotate-45 bg-gold/80" />
      <span className="h-2 w-2 rotate-45 border border-gold/80 bg-gold/20" />
      <span className="h-1 w-1 rotate-45 bg-gold/80" />
      <span className="h-px w-10 bg-gradient-to-r from-gold/60 to-transparent" />
    </div>
  );
}

const phoneOf = (number: string) => (number ? `+${number.replace(/^\+/, '')}` : '');

// The privacy summary's newsletter point goes fourth (after cookies), and
// only while the newsletter is switched on.
const summaryPoints = (points: string[], newsletter: string | null): string[] =>
  newsletter ? [...points.slice(0, 3), newsletter, ...points.slice(3)] : points;

/** One policy page (terms, privacy, refunds, shipping), filled in from the store settings. */
export default function PolicyPage({ policy }: { policy: PolicyKey }) {
  const { t, i18n } = useTranslation();
  const settingsQuery = usePublicSettings();
  const contactEmail = useContactEmail();
  const facts = policyFacts(settingsQuery.data, {
    email: contactEmail,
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
      {/* As wide as a comfortable line of text plus the sheet's margins, so
          the sheet fits its words with no empty strip down one side. */}
      <article className="lg:max-w-[calc(65ch+7rem)]">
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
              {summaryPoints(
                t(`policies.summary.${policy}`, { returnObjects: true }) as string[],
                policy === 'privacy' && facts.newsletter ? t('policies.summaryNewsletter') : null
              ).map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>
        )}

        {/* The full text set as a page of an old printed book, on the top
            sheet of a short pile of the shop's paper. */}
        <PaperSheet stacked className="leading-7">
          <div className="max-w-[65ch] space-y-10">
            {/* The running head, as printed across the top of a book's page:
                the book's name on one side, the chapter's on the other. */}
            <div
              aria-hidden="true"
              className={cn(
                'flex items-baseline justify-between gap-4 border-b border-border/70 pb-2 text-sm italic opacity-70',
                SMALL_CAPS
              )}
            >
              <span>{t('policies.runningHead')}</span>
              <span>{title}</span>
            </div>

            {/* Shipping and refunds: the key facts at a glance, taped to the
                top of the sheet, before the full text (which then needs no
                intro). The note follows the site's language. */}
            {policy === 'shipping' && settings && (
              <TapedNote>
                <DeliveryFactsCard settings={settings} />
              </TapedNote>
            )}
            {/* Readers abroad: zones, charges and prices in their currency live
                on their own page; the policy text below stays the binding rules. */}
            {policy === 'shipping' && settings?.international.enabled && (
              <p className="text-center">
                <Link
                  to="/delivery-abroad"
                  className="underline decoration-border underline-offset-[6px] transition hover:text-ember hover:decoration-ember"
                >
                  {t('policies.abroadLink')}
                </Link>
              </p>
            )}
            {policy === 'refunds' && settings && (
              <TapedNote>
                <RefundFactsCard settings={settings} />
              </TapedNote>
            )}

            {/* The text is English and binding, so it reads left to right even in Urdu. */}
            <div lang="en" dir="ltr" className="space-y-10 text-start">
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
                <nav
                  aria-label={CONTENTS_LABEL}
                  className="border-y border-border/70 py-5 lg:hidden"
                >
                  <p className="text-sm text-accent [font-variant-caps:all-small-caps] tracking-caps">
                    {CONTENTS_LABEL}
                  </p>
                  <ol className="mt-3 space-y-1.5">
                    {content.sections.map((section, index) => (
                      <li key={section.heading}>
                        <Link
                          to={{ hash: sectionAnchor(section) }}
                          className="group flex items-baseline gap-3"
                        >
                          <span className="transition group-hover:text-ember">
                            {section.heading}
                          </span>
                          <span
                            aria-hidden="true"
                            className="min-w-6 flex-1 border-b border-dotted border-border transition group-hover:border-ember/50"
                          />
                          <span className="text-sm text-accent">{toRoman(index + 1)}</span>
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
                  className="scroll-mt-[calc(var(--header-h,8rem)+2rem)]"
                >
                  {/* An ornament between sections, and under the intro; with
                      no intro, nothing above the first section to divide. */}
                  {!(index === 0 && HAS_FACTS_CARD.includes(policy)) && (
                    <Ornament className="mb-10" />
                  )}
                  <p
                    aria-hidden="true"
                    className={cn('text-center text-sm text-accent', SMALL_CAPS)}
                  >
                    {toRoman(index + 1)}
                  </p>
                  <h2 className="mb-5 mt-1 text-balance text-center text-2xl">{section.heading}</h2>
                  {section.paragraphs?.map((paragraph) => (
                    <p key={paragraph} className="mb-3 hyphens-auto opacity-85 sm:text-justify">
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

              {/* The tailpiece that closes a printed chapter. */}
              <Ornament className="pt-2" />
            </div>
          </div>
        </PaperSheet>
      </article>
    </PolicyLayout>
  );
}
