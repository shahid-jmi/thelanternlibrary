// Page titles, descriptions and structured data shared by the app (which
// sets them in the browser) and the server side: link previews in api/seo.ts
// and the details put in each page by seoPage.ts.
// Keep this file free of imports so the Pages function can use it as-is.

export const SITE_NAME = 'The Lantern Library';

/** The home page's title in search results: the name, and what the shop sells. */
export const HOME_TITLE = `${SITE_NAME}: Books & Keepsakes from Kashmir`;

export const INSTAGRAM_HANDLE = 'thelanternlibraryy';
export const INSTAGRAM_URL = `https://instagram.com/${INSTAGRAM_HANDLE}`;

export const DEFAULT_DESCRIPTION =
  'Books and keepsakes from Kashmir — handpicked Urdu and English books, postcards, stamps, handwritten letters and small things from the valley, delivered across India.';

/** Shared when a page has no picture of its own (1200×630, served from /public). */
export const DEFAULT_IMAGE_PATH = '/share-card.jpg';

/** The square logo, for search engines' "logo" field (served from /public). */
export const LOGO_IMAGE_PATH = '/og-image.png';

/** "The Alchemist — The Lantern Library", or the home title. */
export function pageTitle(title?: string | null): string {
  return title ? `${title} — ${SITE_NAME}` : HOME_TITLE;
}

/** First ~160 characters on one line, cut at a word, for meta descriptions. */
export function summarize(text: string | null | undefined, max = 160): string {
  const flat = (text ?? '').replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:—-]+$/, '')}…`;
}

type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'untracked';

export interface SellableForSeo {
  name: string;
  description: string;
  slug: string;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  stockStatus: StockStatus;
  ratingAverage: number;
  ratingCount: number;
  /** Books only. */
  author?: string;
  category?: string;
}

const availabilityOf = (item: Pick<SellableForSeo, 'isAvailable' | 'stockStatus'>) =>
  !item.isAvailable
    ? 'https://schema.org/Discontinued'
    : item.stockStatus === 'out_of_stock'
      ? 'https://schema.org/OutOfStock'
      : item.stockStatus === 'low_stock'
        ? 'https://schema.org/LimitedAvailability'
        : 'https://schema.org/InStock';

/**
 * schema.org Product (and Book) data, so search results can show the price,
 * stock and star rating. `url` is the page's full canonical address.
 */
export function productJsonLd(item: SellableForSeo, url: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': item.author ? ['Product', 'Book'] : 'Product',
    name: item.name,
    description: summarize(item.description, 500),
    url,
    ...(item.imageUrl ? { image: [item.imageUrl] } : {}),
    ...(item.author ? { author: { '@type': 'Person', name: item.author } } : {}),
    ...(item.category ? { category: item.category } : {}),
    brand: { '@type': 'Brand', name: SITE_NAME },
    offers: {
      '@type': 'Offer',
      url,
      price: item.price,
      priceCurrency: 'INR',
      availability: availabilityOf(item),
      itemCondition: 'https://schema.org/NewCondition',
    },
    ...(item.ratingCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: item.ratingAverage,
            reviewCount: item.ratingCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
  };
}

export interface Crumb {
  name: string;
  /** Path on the site, e.g. "/category/postcards". */
  path: string;
}

/** The "Home › Postcards › Dal Lake Postcard" trail shown in search results. */
export function breadcrumbJsonLd(origin: string, crumbs: Crumb[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: `${origin}${crumb.path}`,
    })),
  };
}

/** For the home page: the site's name, as search results show it, and the shop itself. */
export function homeJsonLd(origin: string): Record<string, unknown>[] {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: `${origin}/`,
    },
    storeJsonLd(origin, [INSTAGRAM_URL]),
  ];
}

function storeJsonLd(origin: string, sameAs: string[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BookStore',
    name: SITE_NAME,
    url: `${origin}/`,
    logo: `${origin}${LOGO_IMAGE_PATH}`,
    image: `${origin}${DEFAULT_IMAGE_PATH}`,
    description: DEFAULT_DESCRIPTION,
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Srinagar',
      addressRegion: 'Jammu and Kashmir',
      addressCountry: 'IN',
    },
    sameAs,
  };
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** JSON for a <script type="application/ld+json">, safe inside HTML. */
export function jsonLdScript(data: Record<string, unknown> | Record<string, unknown>[]): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
