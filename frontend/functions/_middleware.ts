/**
 * Cloudflare Pages: does what vercel.json's rewrites do on Vercel.
 *
 *   /sitemap.xml, /robots.txt  → built by api/seo.ts
 *   a page opened by a link-preview bot (WhatsApp, Facebook…) → its share card
 *   any other page             → index.html with that page's title, description
 *                                and text filled in, or a 404 (seoPage.ts)
 *   files                      → as they are
 *
 * public/_routes.json keeps it off scripts and images, which would otherwise
 * use up the free daily function calls; add new files in public/ there.
 * Settings (VITE_API_URL, VITE_ALLOW_INDEXING, VITE_COMING_SOON) come from the
 * Pages project's environment variables.
 */
import { seoResponse, type SeoEnv } from '../api/seo';
import { fillPage, pageDetails } from '../src/app/lib/seoPage';

// Same list as vercel.json, matched the same way (case-sensitive).
const PREVIEW_BOT =
  /(facebookexternalhit|Facebot|WhatsApp|Twitterbot|LinkedInBot|Slackbot|TelegramBot|Discordbot|Pinterest|redditbot|SkypeUriPreview|Embedly|Iframely|vkShare|Snapchat)/;

// Search engines wait for a sleeping backend (5-7 s to wake), so they get the
// details.
// Visitors don't: past this they get the plain page and the app fills it in.
const CRAWLER = /bot|crawl|spider|slurp|google|bing/i;
const CRAWLER_TIMEOUT_MS = 10_000;
const VISITOR_TIMEOUT_MS = 800;

// On Vercel a real file (image, script, og-image.png) wins over the rewrites;
// here anything whose last segment has a dot counts as a file.
const isFile = (pathname: string) => /\.[^/]+$/.test(pathname);

/** The part of Cloudflare's PagesFunction context this uses. */
export interface MiddlewareContext {
  request: Request;
  env: SeoEnv;
  next: () => Promise<Response>;
}

export const onRequest = async ({ request, env, next }: MiddlewareContext): Promise<Response> => {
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
