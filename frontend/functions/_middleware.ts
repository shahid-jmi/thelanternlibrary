/**
 * Cloudflare Pages: does what vercel.json's rewrites do on Vercel.
 *
 *   /sitemap.xml, /robots.txt  → built by api/seo.ts
 *   a page opened by a link-preview bot (WhatsApp, Facebook…) → its share card
 *   everything else            → the built site (Pages serves index.html for
 *                                app routes, since dist has no 404.html)
 *
 * public/_routes.json keeps it off scripts and images, which would otherwise
 * use up the free daily function calls; add new files in public/ there. Settings (VITE_API_URL, VITE_ALLOW_INDEXING)
 * come from the Pages project's environment variables.
 */
import { seoResponse, type SeoEnv } from '../api/seo';

// Same list as vercel.json, matched the same way (case-sensitive).
const PREVIEW_BOT =
  /(facebookexternalhit|Facebot|WhatsApp|Twitterbot|LinkedInBot|Slackbot|TelegramBot|Discordbot|Pinterest|redditbot|SkypeUriPreview|Embedly|Iframely|vkShare|Snapchat)/;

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

  return next();
};
