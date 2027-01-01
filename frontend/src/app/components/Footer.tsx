import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Instagram, Mail, MapPin, MessageCircle } from 'lucide-react';
import { Logo } from '@/app/components/Logo';
import { BotanicalCorner } from '@/app/components/Botanicals';
import AutumnLeaf from '@/app/components/AutumnLeaf';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, WHATSAPP_URL } from '@/app/lib/site';
import { useContactEmail } from '@/app/lib/contact';
import { POLICY_LINKS } from '@/app/pages/policies/PolicyNav';
import NewsletterSignup from '@/app/components/NewsletterSignup';
import Divider from '@/app/components/Divider';
import { cn } from '@/app/lib/cn';
import { useGiftCardsOnSale, useNewsletterOpen, usePublicSettings } from '@/app/queries/orders';
import GoldRule from '@/app/components/GoldRule';

// Keepsakes first: they're the shop's own, and its main trade. Contact sits
// under Help, with the policies. The wishlist has no icon in the header, so
// it's listed here with the shop's pages.
const EXPLORE_LINKS: { labelKey: string; href: string }[] = [
  { labelKey: 'footer.keepsakes', href: '/keepsakes' },
  { labelKey: 'nav.catalog', href: '/catalog' },
  { labelKey: 'nav.giftCards', href: '/gift-cards' },
  { labelKey: 'account.tab.wishlist', href: '/wishlist' },
  { labelKey: 'nav.about', href: '/about' },
];

const HEADING = 'mb-4 text-sm uppercase tracking-[0.2em] text-accent';
const LIST = 'space-y-2.5 text-[16px]';
const LINK = 'tap-target opacity-80 transition hover:text-ember hover:opacity-100';

/**
 * The footer: the newsletter as its own centred strip, then four columns
 * (the shop, where to go, help and policies, how to reach us), then the
 * shop's motto as its closing signature with the copyright under it.
 * Straight under the homepage's dark "Write to us" band it starts with no
 * gap (see .site-footer in styles/index.css).
 */
export default function Footer() {
  const { t } = useTranslation();
  const contactEmail = useContactEmail();
  // The gift card link shows only while they're sold on the site.
  const giftCardsOnSale = useGiftCardsOnSale();
  // Delivery abroad heads the help list while it is switched on.
  const abroad = usePublicSettings().data?.international.enabled ?? false;
  // The sign-up strip shows only while the newsletter is switched on.
  const newsletterOpen = useNewsletterOpen();

  return (
    <footer className="site-footer relative mt-12 overflow-hidden border-t border-border sm:mt-20">
      <BotanicalCorner className="pointer-events-none absolute -bottom-4 -left-3 h-24 w-24 text-accent opacity-45 sm:h-40 sm:w-40" />
      <BotanicalCorner
        flip
        className="pointer-events-none absolute -bottom-4 -right-3 h-24 w-24 text-accent opacity-45 sm:h-40 sm:w-40"
      />

      {newsletterOpen && (
        <>
          <NewsletterSignup className="mx-auto max-w-2xl px-4 pt-12 text-center sm:px-6 sm:pt-16" />
          <Divider />
        </>
      )}

      <div
        className={cn(
          'mx-auto grid max-w-6xl gap-10 px-4 text-center sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1.25fr] md:gap-10 md:text-start lg:gap-12 lg:px-8',
          // Without the sign-up strip above, the columns open the footer.
          !newsletterOpen && 'pt-12 sm:pt-16'
        )}
      >
        <div>
          <Link to="/" className="inline-block">
            <Logo variant="mark" className="h-20! sm:h-24!" />
          </Link>
          {/* The tagline in the shop's voice, quieter than the column headings,
              led by a small Chinar leaf in the autumn colours the homepage
              leaves once had: Kashmir's tree beside "From Kashmir to Kashmir". */}
          <p className="mt-4 flex items-center justify-center gap-2.5 text-lg text-accent md:justify-start">
            <AutumnLeaf className="leaf-shadow h-8 w-8 -rotate-[24deg] rtl:rotate-[24deg]" />
            {t('site.tagline')}
          </p>
          <p className="mx-auto mt-1 max-w-xs text-[16px] italic leading-7 opacity-75 md:mx-0">
            {t('footer.blurb')}
          </p>
        </div>

        {/* Phones: Explore and Help side by side, Find us under them; md+:
            each its own column. */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 text-start md:contents">
          <nav aria-label={t('footer.quickLinks')}>
            <h3 className={HEADING}>{t('footer.quickLinks')}</h3>
            <ul className={LIST}>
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
          <nav aria-label={t('footer.help')}>
            <h3 className={HEADING}>{t('footer.help')}</h3>
            <ul className={LIST}>
              {abroad && (
                <li>
                  <Link to="/delivery-abroad" className={LINK}>
                    {t('abroad.pageTitle')}
                  </Link>
                </li>
              )}
              {POLICY_LINKS.map((link) => (
                <li key={link.key}>
                  <Link to={link.href} className={LINK}>
                    {t(`policies.title.${link.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="col-span-2 md:col-span-1">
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
                  {/* Wraps in a narrow column rather than running off. */}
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

      {/* The closing signature: an ornament, the shop's motto (kept exactly
          as written in both languages, not a translation string, so it never
          changes with the language switch), and the copyright under it. The
          bottom padding (on every width) keeps the floating buttons (back-to-top
          stacked on WhatsApp) off the last line. */}
      <figure className="mx-auto max-w-xl px-4 pb-36 pt-16 text-center sm:pt-20 md:pb-24">
        <GoldRule className="mb-6 max-w-[12rem]" />
        <p
          lang="ur"
          dir="rtl"
          className="urdu-display urdu-words text-4xl leading-[1.6] text-accent sm:text-5xl"
        >
          مکتوب
        </p>
        <figcaption lang="en" dir="ltr" className="mt-1 text-lg italic opacity-75 sm:text-xl">
          What is written for you will find you
        </figcaption>
        <p className="mt-8 text-sm tracking-[0.12em] opacity-80">
          © {new Date().getFullYear()} The Lantern Library
        </p>
      </figure>
    </footer>
  );
}
