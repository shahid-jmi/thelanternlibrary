import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Instagram, Mail, MapPin, MessageCircle } from 'lucide-react';
import Reveal from '@/app/components/Reveal';
import { Eyebrow } from '@/app/components/ui';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, WHATSAPP_URL } from '@/app/lib/site';
import { useContactEmail } from '@/app/lib/contact';

/**
 * Contact as a letter from the shop (left) beside a ledger of ways to reach
 * us (right). Shares the postcard look of the reader notes above — dashed
 * inner frame, round postmark — and keeps every icon in the site's ember tone.
 */
export default function ContactSection() {
  const { t } = useTranslation();
  const contactEmail = useContactEmail();

  return (
    <section
      id="contact"
      className="mx-auto max-w-6xl scroll-mt-32 px-4 py-8 pb-14 sm:px-6 sm:py-12 sm:pb-20 lg:px-8"
    >
      <Reveal>
        <div className="mb-8 text-center sm:mb-12">
          <Eyebrow className="mb-3">vii.</Eyebrow>
          <h2 className="text-3xl tracking-snug sm:text-4xl">{t('contact.title')}</h2>
        </div>
      </Reveal>

      <div className="grid items-stretch gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
        <Reveal className="h-full">
          <div className="h-full rounded-sm border border-border bg-card p-2.5 shadow-[0_1px_2px_rgba(46,26,8,0.06),0_10px_24px_rgba(46,26,8,0.08)]">
            <div className="relative flex h-full flex-col rounded-[2px] border border-dashed border-accent/40 px-5 pb-6 pt-7 sm:px-10 sm:pb-7 sm:pt-8">
              <span
                aria-hidden="true"
                className="absolute end-4 top-4 flex h-16 w-16 rotate-[-12deg] sm:end-5 sm:top-5 sm:h-20 sm:w-20 items-center justify-center rounded-full border-2 border-ember/35 p-1 text-ember/60"
              >
                <span className="flex h-full w-full flex-col items-center justify-center rounded-full border border-ember/30 text-center leading-none">
                  <span className="text-[9px] uppercase tracking-[0.14em]">
                    {t('contact.postmarkCity')}
                  </span>
                  <span className="mt-1 text-[8px] uppercase tracking-[0.2em] opacity-80">
                    {t('testimonials.postmark')}
                  </span>
                </span>
              </span>

              <p className="pe-16 text-xl italic sm:pe-20 sm:text-2xl">{t('contact.greeting')}</p>
              <p className="mt-5 max-w-md leading-8 opacity-85">{t('contact.subtitle')}</p>
              <p className="mt-3 max-w-md leading-8 opacity-85">{t('contact.letterBody')}</p>

              <div className="mt-8">
                <p className="italic opacity-70">{t('contact.signoff')}</p>
                <p className="mt-1 text-xl">{t('contact.signature')}</p>
              </div>

              <div className="mt-auto pt-8">
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-12 items-center gap-2 rounded-sm bg-ember px-6 text-ember-foreground transition hover:opacity-90"
                >
                  <MessageCircle className="h-4 w-4" />
                  {t('contact.whatsappCta')}
                </a>
              </div>
            </div>
          </div>
        </Reveal>

        <Reveal delay={100} className="h-full">
          <ul className="flex h-full flex-col justify-center divide-y divide-border border-y border-border">
            <ContactRow
              href={WHATSAPP_URL}
              icon={<MessageCircle className="h-5 w-5" />}
              label={t('contact.whatsapp')}
              detail={t('contact.whatsappDetail')}
            />
            <ContactRow
              href={INSTAGRAM_URL}
              icon={<Instagram className="h-5 w-5" />}
              label={t('contact.instagram')}
              detail={`@${INSTAGRAM_HANDLE}`}
            />
            <ContactRow
              href={`mailto:${contactEmail}`}
              icon={<Mail className="h-5 w-5" />}
              label={t('contact.email')}
              detail={contactEmail}
            />
            <ContactRow
              icon={<MapPin className="h-5 w-5" />}
              label={t('contact.location')}
              detail={t('site.location')}
            />
          </ul>
        </Reveal>
      </div>
    </section>
  );
}

function ContactRow({
  href,
  icon,
  label,
  detail,
}: {
  href?: string;
  icon: ReactNode;
  label: string;
  detail: string;
}) {
  const content = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ember/30 text-ember transition group-hover:border-lake group-hover:bg-lake group-hover:text-lake-foreground">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] uppercase tracking-[0.2em] opacity-60">{label}</span>
        <span className="mt-0.5 block break-words text-base transition group-hover:text-lake sm:truncate sm:text-lg">
          {detail}
        </span>
      </span>
      {href && (
        <ArrowUpRight
          aria-hidden="true"
          className="h-5 w-5 shrink-0 opacity-40 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-lake group-hover:opacity-100 rtl:-scale-x-100"
        />
      )}
    </>
  );

  return (
    <li>
      {href ? (
        <a
          href={href}
          // An email address opens the mail app, not an empty new tab.
          {...(href.startsWith('mailto:') ? {} : { target: '_blank', rel: 'noreferrer' })}
          className="group flex items-center gap-4 px-1 py-4 sm:gap-5 sm:py-5"
        >
          {content}
        </a>
      ) : (
        <div className="flex items-center gap-4 px-1 py-4 sm:gap-5 sm:py-5">{content}</div>
      )}
    </li>
  );
}
