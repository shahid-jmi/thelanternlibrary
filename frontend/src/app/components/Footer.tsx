import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Instagram, Mail, MapPin, MessageCircle } from 'lucide-react';
import { Logo } from '@/app/components/Logo';
import { BotanicalCorner } from '@/app/components/Botanicals';
import {
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
  CONTACT_EMAIL,
  WHATSAPP_URL,
} from '@/app/lib/site';

// Labels are i18n keys.
const QUICK_LINKS: { labelKey: string; href: string; isRoute?: boolean }[] = [
  { labelKey: 'nav.home', href: '/#home' },
  { labelKey: 'nav.library', href: '/catalog', isRoute: true },
  { labelKey: 'nav.about', href: '/about', isRoute: true },
  { labelKey: 'nav.contact', href: '/#contact' },
];

export default function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="relative mt-20 overflow-hidden border-t border-border">
      <BotanicalCorner className="pointer-events-none absolute -bottom-4 -left-3 h-40 w-40 text-accent opacity-45" />
      <BotanicalCorner
        flip
        className="pointer-events-none absolute -bottom-4 -right-3 h-40 w-40 text-accent opacity-45"
      />
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-14 sm:px-6 md:grid-cols-3 lg:px-8">
        <div>
          <Logo variant="mark" />
          <p className="mt-4 text-[10px] uppercase tracking-[0.3em] text-ember">
            {t('site.tagline')}
          </p>
          <p className="mt-5 max-w-xs text-sm italic leading-7 opacity-70">
            {t('footer.blurb')}
          </p>
        </div>
        <div>
          <h3 className="mb-5 text-[10px] uppercase tracking-[0.3em] text-accent">
            {t('footer.quickLinks')}
          </h3>
          <ul className="space-y-2.5">
            {QUICK_LINKS.map((link) =>
              link.isRoute ? (
                <li key={link.labelKey}>
                  <Link
                    to={link.href}
                    className="text-sm opacity-70 transition hover:text-ember hover:opacity-100"
                  >
                    {t(link.labelKey)}
                  </Link>
                </li>
              ) : (
                <li key={link.labelKey}>
                  <a
                    href={link.href}
                    className="text-sm opacity-70 transition hover:text-ember hover:opacity-100"
                  >
                    {t(link.labelKey)}
                  </a>
                </li>
              )
            )}
          </ul>
        </div>
        <div>
          <h3 className="mb-5 text-[10px] uppercase tracking-[0.3em] text-accent">
            {t('footer.findUs')}
          </h3>
          <ul className="space-y-3.5">
            <li>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 text-sm opacity-70 transition hover:text-ember hover:opacity-100"
              >
                <MessageCircle className="h-4 w-4 text-accent" strokeWidth={1.5} />
                {t('contact.whatsapp')}
              </a>
            </li>
            <li>
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 text-sm opacity-70 transition hover:text-ember hover:opacity-100"
              >
                <Instagram className="h-4 w-4 text-accent" strokeWidth={1.5} />@{INSTAGRAM_HANDLE}
              </a>
            </li>
            <li>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="flex items-center gap-3 text-sm opacity-70 transition hover:text-ember hover:opacity-100"
              >
                <Mail className="h-4 w-4 text-accent" strokeWidth={1.5} />
                {CONTACT_EMAIL}
              </a>
            </li>
            <li className="flex items-center gap-3 text-sm opacity-70">
              <MapPin className="h-4 w-4 text-accent" strokeWidth={1.5} />
              {t('site.location')}
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border/60 py-5 text-center text-[10px] uppercase tracking-[0.3em] opacity-55">
        © {new Date().getFullYear()} The Lantern Library
        <span className="mx-2" aria-hidden="true">·</span>
        {t('site.tagline')}
      </div>
    </footer>
  );
}
