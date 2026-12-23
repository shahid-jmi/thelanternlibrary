import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Instagram, Mail, MapPin, MessageCircle } from 'lucide-react';
import { Logo } from '@/app/components/Logo';
import { BotanicalCorner } from '@/app/components/Botanicals';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, WHATSAPP_URL } from '@/app/lib/site';
import { useContactEmail } from '@/app/lib/contact';
import { POLICY_LINKS } from '@/app/pages/policies/PolicyNav';
import NewsletterSignup from '@/app/components/NewsletterSignup';
import Divider from '@/app/components/Divider';
import { useGiftCardsOnSale } from '@/app/queries/orders';

// Keepsakes first after Home: they're the shop's own, and its main trade.
const EXPLORE_LINKS: { labelKey: string; href: string }[] = [
  { labelKey: 'nav.home', href: '/#home' },
  { labelKey: 'footer.keepsakes', href: '/keepsakes' },
  { labelKey: 'nav.catalog', href: '/catalog' },
  { labelKey: 'nav.giftCards', href: '/gift-cards' },
  { labelKey: 'nav.about', href: '/about' },
  { labelKey: 'nav.contact', href: '/#contact' },
];

const HEADING = 'mb-4 text-sm uppercase tracking-[0.2em] text-accent';
const LINK = 'opacity-80 transition hover:text-ember hover:opacity-100';

/**
 * The footer: the newsletter as its own centred strip, then the shop (logo,
 * tagline, one line of voice), where to go, and how to reach us, then the
 * policies and the copyright. Straight under the homepage's dark "Write to
 * us" band it starts with no gap (see .site-footer in styles/index.css).
 */
export default function Footer() {
  const { t } = useTranslation();
  const contactEmail = useContactEmail();
  // The gift card link shows only while they're sold on the site.
  const giftCardsOnSale = useGiftCardsOnSale();

  return (
    <footer className="site-footer relative mt-12 overflow-hidden border-t border-border sm:mt-20">
      <BotanicalCorner className="pointer-events-none absolute -bottom-4 -left-3 h-24 w-24 text-accent opacity-45 sm:h-40 sm:w-40" />
      <BotanicalCorner
        flip
        className="pointer-events-none absolute -bottom-4 -right-3 h-24 w-24 text-accent opacity-45 sm:h-40 sm:w-40"
      />

      <NewsletterSignup className="mx-auto max-w-2xl px-4 pt-12 text-center sm:px-6 sm:pt-16" />
      <Divider />

      <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-10 text-center sm:px-6 md:grid-cols-[1.3fr_1fr_1fr] md:gap-12 md:pb-14 md:text-start lg:px-8">
        <div>
          <Link to="/" className="inline-block">
            <Logo variant="mark" className="h-20! sm:h-24!" />
          </Link>
          <p className="mt-4 text-sm uppercase tracking-[0.25em] text-ember">{t('site.tagline')}</p>
          <p className="mx-auto mt-3 max-w-xs text-[16px] italic leading-7 opacity-75 md:mx-0">
            {t('footer.blurb')}
          </p>
        </div>

        {/* Phones: Explore and Find us side by side; md+: their own columns. */}
        <div className="grid grid-cols-2 gap-6 text-start md:contents">
          <nav aria-label={t('footer.quickLinks')}>
            <h3 className={HEADING}>{t('footer.quickLinks')}</h3>
            <ul className="space-y-2.5 text-[16px]">
              {EXPLORE_LINKS.filter((link) => link.href !== '/gift-cards' || giftCardsOnSale).map(
                (link) => (
                  <li key={link.labelKey}>
                    <Link to={link.href} className={LINK}>
                      {t(link.labelKey)}
                    </Link>
                  </li>
                )
              )}
            </ul>
          </nav>
          <div>
            <h3 className={HEADING}>{t('footer.findUs')}</h3>
            <ul className="space-y-3 text-[16px]">
              <li>
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noreferrer"
                  className={`flex items-center gap-3 ${LINK}`}
                >
                  <MessageCircle className="h-4.5 w-4.5 shrink-0 text-accent" strokeWidth={1.5} />
                  {t('contact.whatsapp')}
                </a>
              </li>
              <li>
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noreferrer"
                  className={`flex items-center gap-3 ${LINK}`}
                >
                  <Instagram className="h-4.5 w-4.5 shrink-0 text-accent" strokeWidth={1.5} />@
                  {INSTAGRAM_HANDLE}
                </a>
              </li>
              <li>
                <a href={`mailto:${contactEmail}`} className={`flex items-center gap-3 ${LINK}`}>
                  <Mail className="h-4.5 w-4.5 shrink-0 text-accent" strokeWidth={1.5} />
                  {/* Wraps in the narrow phone column rather than running off. */}
                  <span className="min-w-0 break-all">{contactEmail}</span>
                </a>
              </li>
              <li className="flex items-center gap-3 opacity-80">
                <MapPin className="h-4.5 w-4.5 shrink-0 text-accent" strokeWidth={1.5} />
                {t('site.location')}
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* The shop's motto, kept exactly as written in both languages (not a
          translation string, so it never changes with the language switch). */}
      <figure className="mx-auto max-w-xl px-4 pb-10 text-center sm:pb-12">
        <p lang="ur" dir="rtl" className="text-4xl leading-[1.6] text-accent sm:text-5xl">
          مکتوب
        </p>
        <figcaption lang="en" dir="ltr" className="mt-1 text-lg italic opacity-75 sm:text-xl">
          What is written for you will find you
        </figcaption>
      </figure>

      {/* The bottom padding on phones keeps the floating buttons (back-to-top
          stacked on WhatsApp) off the last lines. */}
      <nav
        aria-label={t('policies.navLabel')}
        className="mx-auto flex max-w-6xl flex-wrap justify-center gap-x-6 gap-y-2 border-t border-border/60 px-4 pt-6 text-sm sm:px-6 lg:px-8"
      >
        {POLICY_LINKS.map((link) => (
          <Link key={link.key} to={link.href} className={LINK}>
            {t(`policies.title.${link.key}`)}
          </Link>
        ))}
      </nav>
      <div className="pb-36 pt-4 text-center text-xs uppercase tracking-[0.25em] opacity-60 md:pb-8 md:pt-5">
        © {new Date().getFullYear()} The Lantern Library
      </div>
    </footer>
  );
}
