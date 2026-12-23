import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Instagram, Mail, MapPin, MessageCircle } from 'lucide-react';
import Reveal from '@/app/components/Reveal';
import Postmark from '@/app/components/Postmark';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, WHATSAPP_URL } from '@/app/lib/site';
import { useContactEmail } from '@/app/lib/contact';

/**
 * Contact as a dark band that closes the page: a short letter from the shop
 * on a cream sheet of writing paper (greeting, a note, a sign-off, a Srinagar
 * postmark), the WhatsApp button under it, and the ways to reach us beside.
 * The shop sells letters, so its own note is written like one.
 */
export default function ContactSection() {
  const { t } = useTranslation();
  const contactEmail = useContactEmail();

  return (
    <section
      id="contact"
      className="dark mt-12 w-full scroll-mt-32 bg-background py-14 text-foreground sm:mt-16 sm:py-20"
    >
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:px-8">
        <Reveal>
          <h2 className="text-3xl tracking-snug sm:text-5xl">{t('contact.title')}</h2>

          {/* The letter: cream paper with a dashed inner rule, resting at a
              slight angle (straight on hover), inked in brown in both themes. */}
          <div className="mt-8 max-w-lg -rotate-1 rounded-[2px] bg-[#f6eedd] p-2.5 text-[#3b2a18] shadow-[0_2px_4px_rgba(0,0,0,0.3),0_18px_40px_rgba(0,0,0,0.4)] transition duration-300 hover:rotate-0 motion-reduce:transition-none sm:p-3">
            <div className="relative rounded-[2px] border border-dashed border-[#b8955a]/60 px-6 pb-7 pt-7 sm:px-9 sm:pb-8 sm:pt-8">
              <Postmark
                place={t('contact.postmarkCity')}
                className="absolute end-4 top-4 h-16 w-16 text-[#8b3a2a]/75 sm:end-5 sm:top-5 sm:h-[4.5rem] sm:w-[4.5rem]"
              />
              <p className="pe-20 text-2xl italic">{t('contact.greeting')}</p>
              <p className="mt-4 text-pretty text-lg leading-8">{t('contact.subtitle')}</p>
              <p className="mt-6 italic opacity-75">{t('contact.signoff')}</p>
              <p className="mt-0.5 text-xl">{t('contact.signature')}</p>
            </div>
          </div>

          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className="mt-9 inline-flex items-center gap-2.5 rounded-sm bg-ember px-8 py-4 text-lg text-ember-foreground shadow-[0_10px_24px_-12px_var(--ember)] transition hover:-translate-y-px hover:brightness-110"
          >
            <MessageCircle className="h-5 w-5" />
            {t('contact.whatsappCta')}
          </a>
        </Reveal>

        <Reveal delay={100}>
          <ul className="divide-y divide-border border-y border-border">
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
      <span className="shrink-0 text-accent">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm opacity-60">{label}</span>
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
