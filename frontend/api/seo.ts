/**
 * Link previews, sitemap and robots.txt. functions/_middleware.ts calls
 * seoResponse() for:
 *
 *   /sitemap.xml          → sitemap  every public page, for search engines
 *   /robots.txt           → robots   crawl rules (closed unless indexing is on)
 *   any page, link bots   → share    title, description and picture for
 *                                    WhatsApp/Facebook/etc. previews
 *
 * Link-preview bots don't run JavaScript, so without this every shared link
 * would show the same generic card.
 */
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_IMAGE_PATH,
  SITE_NAME,
  escapeHtml,
  pageTitle,
  summarize,
  type SellableForSeo,
} from '../src/app/lib/seoShared.js';

/** The runtime settings, from the Pages project's environment variables. */
export interface SeoEnv {
  VITE_API_URL?: string;
  VITE_ALLOW_INDEXING?: string;
  VITE_COMING_SOON?: string;
  /**
   * "true": every page answers with `X-Robots-Tag: noindex`, so search
   * engines leave the whole site out of their results, while robots.txt
   * stays as it is (crawlers must be allowed in to read the header). Set in
   * the production Pages project until launch; see LAUNCH_CHECKLIST.md.
   */
  SITE_NOINDEX?: string;
}

export type SeoKind = 'sitemap' | 'robots' | 'share';

// The backend may be waking from sleep; past this the generic card is sent.
const API_TIMEOUT_MS = 6000;

export interface ShareMeta {
  title: string;
  description: string;
  image: string;
  url: string;
  type: 'website' | 'product';
  price?: number;
}

interface SitemapEntry {
  slug: string;
  updatedAt: string;
}

export interface SitemapData {
  books: SitemapEntry[];
  products: SitemapEntry[];
  categories: SitemapEntry[];
}

interface StaticPage {
  title: string | null;
  description: string;
  /** Left out of the sitemap. */
  unlisted?: boolean;
}

export const STATIC_PAGES: Record<string, StaticPage> = {
  '/': { title: null, description: DEFAULT_DESCRIPTION },
  '/catalog': {
    title: 'Books',
    description:
      'Urdu, English and Persian books (fiction, poetry, history and more) from a small bookshop in Srinagar, Kashmir, delivered across India.',
  },
  '/keepsakes': {
    title: 'Keepsakes',
    description:
      'Kashmiri keepsakes from a small shop in Srinagar: postcards, stamps, handwritten letters and more, packed by hand and delivered across India.',
  },
  '/terms': {
    title: 'Terms & Conditions',
    description: 'The terms that apply when you buy from The Lantern Library.',
  },
  '/privacy-policy': {
    title: 'Privacy Policy',
    description: 'What The Lantern Library collects about you, why, and your rights.',
  },
  '/refund-policy': {
    title: 'Refund & Cancellation',
    description: 'How cancellations, returns and refunds work at The Lantern Library.',
  },
  '/shipping-policy': {
    title: 'Shipping Policy',
    description: 'Where and how The Lantern Library delivers, and how long it takes.',
  },
  '/contact': {
    title: 'Contact us',
    description: 'How to reach The Lantern Library in Srinagar, Kashmir.',
  },
  '/about': {
    title: 'About',
    description:
      'The Lantern Library: a small bookshop and keepsake studio in Srinagar, Kashmir. Urdu and English books and Kashmiri keepsakes, delivered across India.',
  },
  '/delivery-abroad': {
    title: 'Delivery abroad',
    description:
      'Books and keepsakes from Kashmir, posted worldwide: delivery times and charges by region, prices in your currency, and customs.',
  },
  '/gift-cards': {
    title: 'Give a gift card',
    description:
      'Give a gift card for books and keepsakes from Kashmir. It arrives by email and works at checkout for a year.',
    // Selling them online can be switched off in Admin → Settings.
    unlisted: true,
  },
};

// ── Pure builders (tested in src/app/lib/seoServer.test.ts) ─────────────────

export function shareHtml(meta: ShareMeta): string {
  const e = escapeHtml;
  const tags = [
    `<title>${e(meta.title)}</title>`,
    `<meta name="description" content="${e(meta.description)}">`,
    `<link rel="canonical" href="${e(meta.url)}">`,
    `<meta property="og:site_name" content="${e(SITE_NAME)}">`,
    `<meta property="og:title" content="${e(meta.title)}">`,
    `<meta property="og:description" content="${e(meta.description)}">`,
    `<meta property="og:type" content="${meta.type}">`,
    `<meta property="og:url" content="${e(meta.url)}">`,
    `<meta property="og:image" content="${e(meta.image)}">`,
    `<meta property="og:locale" content="en_IN">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${e(meta.title)}">`,
    `<meta name="twitter:description" content="${e(meta.description)}">`,
    `<meta name="twitter:image" content="${e(meta.image)}">`,
  ];
  if (meta.price !== undefined) {
    tags.push(
      `<meta property="product:price:amount" content="${meta.price}">`,
      '<meta property="product:price:currency" content="INR">'
    );
  }
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
${tags.join('\n')}
</head>
<body>
<h1>${e(meta.title)}</h1>
<p>${e(meta.description)}</p>
<p><a href="${e(meta.url)}">${e(meta.url)}</a></p>
</body>
</html>`;
}

export function sitemapXml(origin: string, data: SitemapData): string {
  const day = (iso: string) => iso.slice(0, 10);
  const url = (loc: string, lastmod?: string) =>
    `  <url><loc>${escapeHtml(`${origin}${loc}`)}</loc>${
      lastmod ? `<lastmod>${day(lastmod)}</lastmod>` : ''
    }</url>`;
  const lines = [
    ...Object.entries(STATIC_PAGES)
      .filter(([, page]) => !page.unlisted)
      .map(([path]) => url(path)),
    ...data.categories.map((entry) => url(`/category/${entry.slug}`, entry.updatedAt)),
    ...data.books.map((entry) => url(`/book/${entry.slug}`, entry.updatedAt)),
    ...data.products.map((entry) => url(`/product/${entry.slug}`, entry.updatedAt)),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${lines.join('\n')}
</urlset>
`;
}

export function robotsTxt(origin: string, indexable: boolean): string {
  if (!indexable) {
    // Dev, staging, previews, and production before launch.
    return 'User-agent: *\nDisallow: /\n';
  }
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /account',
    'Disallow: /cart',
    'Disallow: /checkout',
    'Disallow: /wishlist',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
}

// ── Talking to the backend ──────────────────────────────────────────────────

const apiBase = (env: SeoEnv) => (env.VITE_API_URL ?? '').replace(/\/+$/, '');

/** A backend answer. Status 0: not configured, too slow or unreachable. */
export async function readApi<T>(
  path: string,
  env: SeoEnv,
  timeoutMs = API_TIMEOUT_MS
): Promise<{ status: number; data: T | null }> {
  const base = apiBase(env);
  if (!base) return { status: 0, data: null };
  try {
    const response = await fetch(`${base}${path}`, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: 'application/json' },
      // Cloudflare: keep good answers for a few minutes.
      cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 300, '300-599': 0 } },
    } as RequestInit);
    return {
      status: response.status,
      data: response.ok ? ((await response.json()) as T) : null,
    };
  } catch {
    return { status: 0, data: null };
  }
}

const getJson = async <T>(path: string, env: SeoEnv): Promise<T | null> =>
  (await readApi<T>(path, env)).data;

export interface ApiItem {
  slug: string;
  title?: string;
  name?: string;
  author?: string;
  description: string;
  price: number;
  images: Array<{ url: string; mediumUrl?: string; thumbUrl?: string }>;
  isAvailable: boolean;
  stockStatus: SellableForSeo['stockStatus'];
  ratingAverage: number;
  ratingCount: number;
  /** Products only. */
  category?: { name: string; slug: string };
}

export interface ApiCategory {
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  coverImage: { url: string; key: string | null };
}

const SAFE_SEGMENT = /^[A-Za-z0-9-]{1,100}$/;

export function itemMeta(section: 'book' | 'product', item: ApiItem, origin: string): ShareMeta {
  const name = item.title ?? item.name ?? '';
  return {
    title: pageTitle(item.author ? `${name} by ${item.author}` : name),
    description: summarize(item.description) || DEFAULT_DESCRIPTION,
    image: item.images[0]?.url ?? `${origin}${DEFAULT_IMAGE_PATH}`,
    url: `${origin}/${section}/${item.slug}`,
    type: 'product',
    price: item.price,
  };
}

export function categoryMeta(category: ApiCategory, origin: string): ShareMeta {
  return {
    title: pageTitle(category.name),
    description: summarize(category.description || category.tagline) || DEFAULT_DESCRIPTION,
    image: category.coverImage.key ? category.coverImage.url : `${origin}${DEFAULT_IMAGE_PATH}`,
    url: `${origin}/category/${category.slug}`,
    type: 'website',
  };
}

/** What a page should look like when shared. Unknown pages get the shop's card. */
export async function shareMetaFor(path: string, origin: string, env: SeoEnv): Promise<ShareMeta> {
  const fallbackImage = `${origin}${DEFAULT_IMAGE_PATH}`;
  const clean = `/${path.replace(/^\/+/, '').replace(/\/+$/, '')}`;
  const [, section, key] = clean.split('/');

  if ((section === 'book' || section === 'product') && key && SAFE_SEGMENT.test(key)) {
    const item = await getJson<ApiItem>(`/${section}s/${encodeURIComponent(key)}?lang=en`, env);
    if (item) return itemMeta(section, item, origin);
  }

  if (section === 'category' && key && SAFE_SEGMENT.test(key)) {
    const category = await getJson<ApiCategory>(
      `/categories/${encodeURIComponent(key)}?lang=en`,
      env
    );
    if (category) return categoryMeta(category, origin);
  }

  const known = STATIC_PAGES[clean];
  return {
    title: pageTitle(known?.title),
    description: known?.description ?? DEFAULT_DESCRIPTION,
    image: fallbackImage,
    url: `${origin}${known ? clean : '/'}`,
    type: 'website',
  };
}

// ── Handler ─────────────────────────────────────────────────────────────────

const respond = (body: string, contentType: string, status = 200, cacheSeconds = 600) =>
  new Response(body, {
    status,
    headers: {
      'Content-Type': `${contentType}; charset=utf-8`,
      // Lets a CDN in front cache it; a stale copy is fine while it refreshes.
      'Cache-Control': `public, s-maxage=${cacheSeconds}, stale-while-revalidate=86400`,
    },
  });

/** The response for one kind of SEO request. */
export async function seoResponse(
  kind: SeoKind,
  path: string,
  origin: string,
  env: SeoEnv
): Promise<Response> {
  if (kind === 'robots') {
    return respond(robotsTxt(origin, env.VITE_ALLOW_INDEXING === 'true'), 'text/plain', 200, 3600);
  }

  if (kind === 'sitemap') {
    const data = await getJson<SitemapData>('/seo/sitemap', env);
    if (!data) {
      return new Response('Sitemap temporarily unavailable', {
        status: 503,
        headers: { 'Retry-After': '600' },
      });
    }
    return respond(sitemapXml(origin, data), 'application/xml', 200, 3600);
  }

  const meta = await shareMetaFor(path, origin, env);
  return respond(shareHtml(meta), 'text/html');
}
