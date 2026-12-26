/**
 * What a page says before its JavaScript runs. The site is drawn in the
 * browser, so index.html on its own is the same for every address; this fills
 * in the real title, description, structured data and text for the address
 * asked for, and answers 404 for pages that don't exist.
 *
 * Everyone gets the same details (search engines and visitors), and the app
 * then replaces them with the full page (see usePageMeta).
 *
 * Runs in functions/_middleware.ts, so nothing here may use import.meta.env.
 */
import {
  STATIC_PAGES,
  categoryMeta,
  itemMeta,
  readApi,
  type ApiCategory,
  type ApiItem,
  type SeoEnv,
  type ShareMeta,
} from '../../../api/seo';
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_IMAGE_PATH,
  breadcrumbJsonLd,
  escapeHtml,
  homeJsonLd,
  jsonLdScript,
  pageTitle,
  productJsonLd,
  type Crumb,
} from './seoShared';
import { GALLERY_SIZES, HERO_PHOTO, itemSrcSet } from './imageSizes';

export interface PageDetails {
  status: 200 | 404;
  meta: ShareMeta;
  heading: string;
  /** Plain text for the body, one entry per paragraph. */
  text: string[];
  crumbs: Crumb[];
  /** The books or products on a list page, so crawlers can follow them. */
  items?: Crumb[];
  jsonLd: Record<string, unknown>[];
  /**
   * The page's main photo, fetched before the app runs (the browser would
   * otherwise find it only once the scripts have built the page). Exactly
   * what the app's <img> asks for, so it downloads once.
   */
  preload?: { href: string; srcSet: string; sizes: string };
}

const HOME: Crumb = { name: 'Home', path: '/' };
const BOOKS: Crumb = { name: 'Books', path: '/catalog' };
const KEEPSAKES: Crumb = { name: 'Keepsakes', path: '/keepsakes' };

// Addresses the app has besides STATIC_PAGES and items: private, or for one
// person. They need no details here, only to not be answered with a 404, and
// the middleware keeps them out of search results.
// Keep in step with the routes in App.tsx; seoPage.test.ts checks.
const PRIVATE_PAGE =
  /^\/(cart|checkout|wishlist|reset-password|newsletter\/unsubscribe|cart-reminders\/unsubscribe|order\/[^/]+|book\/[^/]+\/order|account(\/.*)?|admin(\/.*)?)$/;
const ITEM_PAGE = /^\/(book|product|category)\/([^/]+)$/;
const SAFE_SEGMENT = /^[A-Za-z0-9-]{1,100}$/;

const cleanPath = (pathname: string) => `/${pathname.replace(/^\/+|\/+$/g, '')}`;

export const isPrivatePage = (pathname: string): boolean =>
  PRIVATE_PAGE.test(cleanPath(pathname).toLowerCase());

export const isAppPage = (pathname: string): boolean => {
  const path = cleanPath(pathname).toLowerCase();
  return path in STATIC_PAGES || ITEM_PAGE.test(path) || isPrivatePage(path);
};

// The most the API gives in one page; the sitemap lists the rest.
const LIST_SIZE = 60;

/** Links to the newest books, or a category's newest products; none if the API can't say. */
async function listItems(
  kind: 'book' | 'product',
  filter: string,
  env: SeoEnv,
  timeoutMs: number
): Promise<Crumb[]> {
  const { data } = await readApi<{ books?: ApiItem[]; products?: ApiItem[] }>(
    `/${kind}s?lang=en&pageSize=${LIST_SIZE}${filter}`,
    env,
    timeoutMs
  );
  return (data?.books ?? data?.products ?? []).map((item) => ({
    name: item.title ?? item.name ?? '',
    path: `/${kind}/${item.slug}`,
  }));
}

const missing = (origin: string, heading: string): PageDetails => ({
  status: 404,
  meta: {
    title: pageTitle(heading),
    description: DEFAULT_DESCRIPTION,
    image: `${origin}${DEFAULT_IMAGE_PATH}`,
    url: `${origin}/`,
    type: 'website',
  },
  heading,
  text: [],
  crumbs: [HOME, BOOKS],
  jsonLd: [],
});

/** The details for an address, or null to send the page as it is. */
export async function pageDetails(
  pathname: string,
  origin: string,
  env: SeoEnv,
  timeoutMs: number
): Promise<PageDetails | null> {
  const path = cleanPath(pathname);
  if (!isAppPage(path)) return missing(origin, 'This page isn’t on our shelves');

  const known = STATIC_PAGES[path.toLowerCase()];
  if (known) {
    const isHome = path === '/';
    const crumbs = isHome ? [] : [HOME, { name: known.title ?? '', path: path.toLowerCase() }];
    return {
      status: 200,
      meta: {
        title: pageTitle(known.title),
        description: known.description,
        image: `${origin}${DEFAULT_IMAGE_PATH}`,
        url: `${origin}${path.toLowerCase()}`,
        type: 'website',
      },
      heading: known.title ?? pageTitle(),
      text: [known.description],
      crumbs: isHome ? [BOOKS, KEEPSAKES, { name: 'About', path: '/about' }] : crumbs,
      items:
        path.toLowerCase() === BOOKS.path
          ? await listItems('book', '', env, timeoutMs)
          : path.toLowerCase() === KEEPSAKES.path
            ? await listItems('product', '', env, timeoutMs)
            : [],
      jsonLd: isHome ? homeJsonLd(origin) : [],
      ...(isHome
        ? { preload: { href: HERO_PHOTO.src, srcSet: HERO_PHOTO.srcSet, sizes: HERO_PHOTO.sizes } }
        : {}),
    };
  }

  const [, section, key] = path.match(ITEM_PAGE) ?? [];
  if (!section || !SAFE_SEGMENT.test(key)) return null;

  if (section === 'category') {
    const [{ status, data }, items] = await Promise.all([
      readApi<ApiCategory>(`/categories/${key}?lang=en`, env, timeoutMs),
      listItems('product', `&category=${key}`, env, timeoutMs),
    ]);
    if (status === 404) return missing(origin, 'Category not found');
    if (!data) return null;
    const crumbs = [HOME, KEEPSAKES, { name: data.name, path: `/category/${data.slug}` }];
    return {
      status: 200,
      meta: categoryMeta(data, origin),
      heading: data.name,
      text: [data.tagline, data.description].filter((line): line is string => Boolean(line)),
      crumbs,
      items,
      jsonLd: [breadcrumbJsonLd(origin, crumbs)],
    };
  }

  const kind = section === 'book' ? 'book' : 'product';
  const { status, data } = await readApi<ApiItem>(`/${kind}s/${key}?lang=en`, env, timeoutMs);
  if (status === 404) {
    return missing(origin, kind === 'book' ? 'Book not found' : 'Product not found');
  }
  if (!data) return null;

  const name = data.title ?? data.name ?? '';
  const meta = itemMeta(kind, data, origin);
  const photo = data.images[0];
  const crumbs = [
    HOME,
    data.category ? { name: data.category.name, path: `/category/${data.category.slug}` } : BOOKS,
    { name, path: `/${kind}/${data.slug}` },
  ];
  return {
    status: 200,
    meta,
    heading: name,
    text: [...(data.author ? [`by ${data.author}`] : []), data.description, `₹${data.price}`],
    crumbs,
    jsonLd: [
      productJsonLd(
        {
          name,
          description: data.description,
          slug: data.slug,
          price: data.price,
          imageUrl: data.images[0]?.url ?? null,
          isAvailable: data.isAvailable,
          stockStatus: data.stockStatus,
          ratingAverage: data.ratingAverage,
          ratingCount: data.ratingCount,
          author: data.author,
          category: data.category?.name,
        },
        meta.url
      ),
      breadcrumbJsonLd(origin, crumbs),
    ],
    ...(photo?.thumbUrl
      ? {
          preload: {
            href: photo.thumbUrl,
            srcSet: itemSrcSet({ ...photo, thumbUrl: photo.thumbUrl }),
            sizes: GALLERY_SIZES,
          },
        }
      : {}),
  };
}

// Tags in index.html that the details replace.
const REPLACED_TAGS =
  /\s*<title>[^<]*<\/title>|\s*<meta\s[^>]*(?:name="(?:description|twitter:card)"|property="og:(?:title|description|type|url|image)")[^>]*>/g;

// Out of sight, so nobody sees unstyled text flash by; React clears it when
// it draws the same content properly.
const OFF_SCREEN =
  'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';

/** index.html with the page's details filled in. */
export function fillPage(html: string, page: PageDetails, indexable: boolean): string {
  const e = escapeHtml;
  const { meta } = page;
  // data-page-meta: the app swaps these for its own (see usePageMeta).
  const head = [
    `<title>${e(meta.title)}</title>`,
    `<meta name="description" content="${e(meta.description)}">`,
    `<meta property="og:title" content="${e(meta.title)}">`,
    `<meta property="og:description" content="${e(meta.description)}">`,
    `<meta property="og:type" content="${meta.type}">`,
    `<meta property="og:url" content="${e(meta.url)}">`,
    `<meta property="og:image" content="${e(meta.image)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    ...(page.status === 200
      ? [`<link rel="canonical" href="${e(meta.url)}" data-page-meta="">`]
      : []),
    ...(page.status === 404 || !indexable
      ? ['<meta name="robots" content="noindex" data-page-meta="">']
      : []),
    ...(page.preload
      ? [
          `<link rel="preload" as="image" href="${e(page.preload.href)}" imagesrcset="${e(page.preload.srcSet)}" imagesizes="${e(page.preload.sizes)}" fetchpriority="high">`,
        ]
      : []),
    ...page.jsonLd.map(
      (data) =>
        `<script type="application/ld+json" data-page-meta="">${jsonLdScript(data)}</script>`
    ),
  ].join('\n    ');
  const link = (to: Crumb) => `<a href="${e(to.path)}">${e(to.name)}</a>`;
  const body = [
    ...(page.crumbs.length ? [`<nav>${page.crumbs.map(link).join(' ')}</nav>`] : []),
    `<h1>${e(page.heading)}</h1>`,
    ...page.text.map((line) => `<p>${e(line)}</p>`),
    ...(page.items?.length
      ? [`<ul>${page.items.map((item) => `<li>${link(item)}</li>`).join('')}</ul>`]
      : []),
  ].join('');

  // Functions, not strings, as replacements: a "$&" in a title must stay text.
  return html
    .replace(REPLACED_TAGS, '')
    .replace('</head>', () => `  ${head}\n  </head>`)
    .replace(
      '<div id="root"></div>',
      () => `<div id="root"><div style="${OFF_SCREEN}">${body}</div></div>`
    );
}
