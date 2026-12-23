import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Instagram, Mail, MapPin, MessageCircle } from 'lucide-react';
import Reveal from '@/app/components/Reveal';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, WHATSAPP_URL } from '@/app/lib/site';
import { useContactEmail } from '@/app/lib/contact';

/**
 * Contact as a dark band that closes the page: a short letter from the shop
 * (greeting, the reply time, a sign-off) and one WhatsApp button, beside the
 * ways to reach us.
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
          {/* Written as a short letter from the shop, which sells letters. */}
          <p className="mt-6 text-xl italic opacity-90">{t('contact.greeting')}</p>
          <p className="mt-3 max-w-md text-lg leading-8 opacity-85">{t('contact.subtitle')}</p>
          <p className="mt-3 max-w-md leading-8 opacity-75">{t('contact.letterBody')}</p>
          <p className="mt-6 italic opacity-70">{t('contact.signoff')}</p>
          <p className="mt-1 text-lg">{t('contact.signature')}</p>
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className="mt-8 inline-flex items-center gap-2 rounded-sm bg-ember px-8 py-4 text-lg text-ember-foreground transition hover:brightness-110"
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
