/**
 * Cloudflare Pages runs this before every request:
 *
 *   /sitemap.xml, /robots.txt  → built by api/seo.ts
 *   a page opened by a link-preview bot (WhatsApp, Facebook…) → its share card
 *   any other page             → index.html with that page's title, description
 *                                and text filled in, or a 404 (seoPage.ts)
 *   files                      → as they are
 *
 * Private pages, and the whole site on its *.pages.dev address (a copy of the
 * real one), are also marked noindex for search engines.
 *
 * public/_routes.json keeps it off scripts and images, which would otherwise
 * use up the free daily function calls; add new files in public/ there.
 * Settings (VITE_API_URL, VITE_ALLOW_INDEXING, VITE_COMING_SOON, SITE_NOINDEX)
 * come from the Pages project's environment variables.
 *
 * SITE_NOINDEX=true keeps the whole site out of search results until launch:
 * every page gets `X-Robots-Tag: noindex`. robots.txt and the sitemap are
 * left alone, because a crawler blocked by robots.txt never reads the header.
 */
import { seoResponse, type SeoEnv } from '../api/seo';
import { fillPage, isPrivatePage, pageDetails } from '../src/app/lib/seoPage';
import { withSecurityHeaders } from '../src/app/lib/securityHeaders';

// Apps that fetch a shared link to show a preview card (case-sensitive).
const PREVIEW_BOT =
  /(facebookexternalhit|Facebot|WhatsApp|Twitterbot|LinkedInBot|Slackbot|TelegramBot|Discordbot|Pinterest|redditbot|SkypeUriPreview|Embedly|Iframely|vkShare|Snapchat)/;

// Search engines wait for a sleeping backend (5-7 s to wake), so they get the
// details. Visitors don't: past their limit they get the plain page and the
// app fills it in.
const CRAWLER = /bot|crawl|spider|slurp|google|bing/i;
const CRAWLER_TIMEOUT_MS = 10_000;
const VISITOR_TIMEOUT_MS = 800;

// Anything whose last segment has a dot counts as a file (image, script).
const isFile = (pathname: string) => /\.[^/]+$/.test(pathname);

/** The part of Cloudflare's PagesFunction context this uses. */
export interface MiddlewareContext {
  request: Request;
  env: SeoEnv;
  next: () => Promise<Response>;
}

const keepOutOfSearch = ({ hostname, pathname }: URL, env: SeoEnv) =>
  (env.SITE_NOINDEX === 'true' && pathname !== '/robots.txt' && pathname !== '/sitemap.xml') ||
  hostname.endsWith('.pages.dev') ||
  isPrivatePage(pathname);

export const onRequest = async (context: MiddlewareContext): Promise<Response> => {
  // Pages' _headers file doesn't reach responses from a function, so every
  // page gets the security headers here (see securityHeaders.ts).
  const response = withSecurityHeaders(await answer(context));
  if (keepOutOfSearch(new URL(context.request.url), context.env)) {
    response.headers.set('X-Robots-Tag', 'noindex');
  }
  return response;
};

const answer = async ({ request, env, next }: MiddlewareContext): Promise<Response> => {
  if (request.method !== 'GET' && request.method !== 'HEAD') return next();

  const url = new URL(request.url);
  const { pathname } = url;

  if (pathname === '/sitemap.xml') return seoResponse('sitemap', '/', url.origin, env);
  if (pathname === '/robots.txt') return seoResponse('robots', '/', url.origin, env);

  const agent = request.headers.get('user-agent') ?? '';
  if (!isFile(pathname) && PREVIEW_BOT.test(agent)) {
    return seoResponse('share', pathname, url.origin, env);
  }

  // Before launch every address leads to the holding page.
  if (isFile(pathname) || env.VITE_COMING_SOON === 'true') return next();

  const [response, page] = await Promise.all([
    next(),
    pageDetails(
      pathname,
      url.origin,
      env,
      CRAWLER.test(agent) ? CRAWLER_TIMEOUT_MS : VISITOR_TIMEOUT_MS
    ).catch(() => null),
  ]);
  const isHtml = response.headers.get('content-type')?.includes('text/html');
  if (!page || response.status !== 200 || !isHtml) return response;

  const headers = new Headers(response.headers);
  // These describe the untouched index.html.
  headers.delete('etag');
  headers.delete('last-modified');
  headers.delete('content-length');
  const body =
    request.method === 'HEAD'
      ? null
      : fillPage(await response.text(), page, env.VITE_ALLOW_INDEXING === 'true');
  return new Response(body, { status: page.status, headers });
};
