import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Instagram, Mail, MapPin, MessageCircle } from 'lucide-react';
import { Logo } from '@/app/components/Logo';
import { BotanicalCorner } from '@/app/components/Botanicals';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, WHATSAPP_URL } from '@/app/lib/site';
import { useContactEmail } from '@/app/lib/contact';
import { POLICY_LINKS } from '@/app/pages/policies/PolicyNav';
import NewsletterSignup from '@/app/components/NewsletterSignup';
import { usePublicSettings } from '@/app/queries/orders';

const QUICK_LINKS: { labelKey: string; href: string }[] = [
  { labelKey: 'nav.home', href: '/#home' },
  { labelKey: 'nav.library', href: '/catalog' },
  { labelKey: 'nav.giftCards', href: '/gift-cards' },
  { labelKey: 'nav.about', href: '/about' },
  { labelKey: 'nav.contact', href: '/#contact' },
];

export default function Footer() {
  const { t } = useTranslation();
  const contactEmail = useContactEmail();
  // The gift card link shows only while they're sold on the site.
  const giftCardsOnSale = usePublicSettings().data?.giftCards?.sellOnline ?? false;

  return (
    <footer className="relative mt-12 overflow-hidden border-t border-border sm:mt-20">
      <BotanicalCorner className="pointer-events-none absolute -bottom-4 -left-3 h-24 w-24 text-accent opacity-45 sm:h-40 sm:w-40" />
      <BotanicalCorner
        flip
        className="pointer-events-none absolute -bottom-4 -right-3 h-24 w-24 text-accent opacity-45 sm:h-40 sm:w-40"
      />
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 sm:py-14 md:grid-cols-3 md:gap-12 lg:px-8">
        {/* Phones: the brand centred on top. */}
        <div className="text-center md:text-start">
          <Link to="/" className="inline-block">
            <Logo variant="mark" className="h-20! sm:h-28!" />
          </Link>
          <p className="mt-3 text-[10px] uppercase tracking-[0.3em] text-ember sm:mt-4">
            {t('site.tagline')}
          </p>
          <p className="mx-auto mt-3 max-w-xs text-sm italic leading-7 opacity-70 sm:mt-5 md:mx-0">
            {t('footer.blurb')}
          </p>
          <NewsletterSignup className="mx-auto mt-6 max-w-sm text-start md:mx-0" />
        </div>
        {/* Phones: Quick links and Find us side by side; md+: their own columns. */}
        <div className="grid grid-cols-[2fr_3fr] gap-6 border-t border-border/60 pt-8 md:contents">
          <div>
            <h3 className="mb-4 text-[10px] uppercase tracking-[0.3em] text-accent sm:mb-5">
              {t('footer.quickLinks')}
            </h3>
            <ul className="space-y-2.5">
              {QUICK_LINKS.filter((link) => link.href !== '/gift-cards' || giftCardsOnSale).map(
                (link) => (
                  <li key={link.labelKey}>
                    <Link
                      to={link.href}
                      className="text-sm opacity-70 transition hover:text-lake hover:opacity-100"
                    >
                      {t(link.labelKey)}
                    </Link>
                  </li>
                )
              )}
            </ul>
          </div>
          <div>
            <h3 className="mb-4 text-[10px] uppercase tracking-[0.3em] text-accent sm:mb-5">
              {t('footer.findUs')}
            </h3>
            <ul className="space-y-3.5">
              <li>
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 text-sm opacity-70 transition hover:text-lake hover:opacity-100"
                >
                  <MessageCircle className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.5} />
                  {t('contact.whatsapp')}
                </a>
              </li>
              <li>
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 text-sm opacity-70 transition hover:text-lake hover:opacity-100"
                >
                  <Instagram className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.5} />@
                  {INSTAGRAM_HANDLE}
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${contactEmail}`}
                  className="flex items-center gap-3 text-sm opacity-70 transition hover:text-lake hover:opacity-100"
                >
                  <Mail className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.5} />
                  {/* Wraps in the narrow phone column rather than running off. */}
                  <span className="min-w-0 break-all">{contactEmail}</span>
                </a>
              </li>
              <li className="flex items-center gap-3 text-sm opacity-70">
                <MapPin className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.5} />
                {t('site.location')}
              </li>
            </ul>
          </div>
        </div>
      </div>
      {/* Phones: the tagline is already above, and the bottom padding keeps the
          floating WhatsApp button off the copyright line. */}
      <nav
        aria-label={t('policies.navLabel')}
        className="mx-auto flex max-w-7xl flex-wrap justify-center gap-x-5 gap-y-2 border-t border-border/60 px-4 pt-5 text-xs sm:px-6 lg:px-8"
      >
        {POLICY_LINKS.map((link) => (
          <Link
            key={link.key}
            to={link.href}
            className="opacity-70 transition hover:text-lake hover:opacity-100"
          >
            {t(`policies.title.${link.key}`)}
          </Link>
        ))}
      </nav>
      <div className="pb-24 pt-4 text-center text-[10px] uppercase tracking-[0.3em] opacity-55 md:py-5">
        © {new Date().getFullYear()} The Lantern Library
        <span className="hidden md:inline">
          <span className="mx-2" aria-hidden="true">
            ·
          </span>
          {t('site.tagline')}
        </span>
      </div>
    </footer>
  );
}
