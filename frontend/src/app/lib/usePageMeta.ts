import { useEffect } from 'react';
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_IMAGE_PATH,
  jsonLdScript,
  pageTitle,
  summarize,
} from '@/app/lib/seoShared';

/** Set VITE_ALLOW_INDEXING=true only on the real, launched site. */
export const INDEXING_ALLOWED = import.meta.env.VITE_ALLOW_INDEXING === 'true';

export interface PageMeta {
  /** Page name; " — The Lantern Library" is added. Omit for the site name alone. */
  title?: string | null;
  description?: string | null;
  /** Absolute image URL for share previews. */
  image?: string | null;
  /** The page's preferred address, e.g. "/book/the-alchemist". */
  path?: string;
  type?: 'website' | 'product';
  jsonLd?: Record<string, unknown> | Record<string, unknown>[] | null;
  /** Keep this page out of search results (cart, account, admin). */
  noindex?: boolean;
  /**
   * The page's data isn't here (still loading, or it failed). Leaves the
   * details the server put in the page alone instead of blanking them.
   */
  pending?: boolean;
}

const MANAGED = 'data-page-meta';

const setMeta = (attr: 'name' | 'property', key: string, content: string) => {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    tag.setAttribute(MANAGED, '');
    document.head.appendChild(tag);
  }
  tag.content = content;
};

const removeManaged = (selector: string) =>
  document.head.querySelectorAll(`${selector}[${MANAGED}]`).forEach((node) => node.remove());

const clearManaged = () => {
  removeManaged('link');
  removeManaged('script');
  removeManaged('meta[name="robots"]');
};

/**
 * Sets the browser title, description, canonical link, share tags and
 * structured data for the current page, and puts the defaults back when the
 * page goes away. The server puts the same details in the page before the app
 * runs (seoPage.ts), and gives link-preview bots their own card (api/seo.ts).
 */
export function usePageMeta(meta: PageMeta): void {
  const {
    title,
    description,
    image,
    path,
    type = 'website',
    jsonLd,
    noindex = false,
    pending = false,
  } = meta;
  const jsonLdText = jsonLd ? jsonLdScript(jsonLd) : '';

  useEffect(() => {
    if (pending) return;

    const origin = window.location.origin;
    const fullTitle = pageTitle(title);
    const text = summarize(description) || DEFAULT_DESCRIPTION;
    const url = `${origin}${path ?? window.location.pathname}`;

    // The ones the server put in the page (seoPage.ts) give way to these.
    clearManaged();

    document.title = fullTitle;
    setMeta('name', 'description', text);
    setMeta('property', 'og:title', fullTitle);
    setMeta('property', 'og:description', text);
    setMeta('property', 'og:type', type);
    setMeta('property', 'og:url', url);
    setMeta('property', 'og:image', image || `${origin}${DEFAULT_IMAGE_PATH}`);
    // Item photos and the default card are both wide enough for the large card.
    setMeta('name', 'twitter:card', 'summary_large_image');

    const canonical = document.createElement('link');
    canonical.rel = 'canonical';
    canonical.href = url;
    canonical.setAttribute(MANAGED, '');
    document.head.appendChild(canonical);

    if (noindex || !INDEXING_ALLOWED) setMeta('name', 'robots', 'noindex');

    if (jsonLdText) {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.textContent = jsonLdText;
      script.setAttribute(MANAGED, '');
      document.head.appendChild(script);
    }

    return () => {
      document.title = pageTitle();
      clearManaged();
      setMeta('name', 'description', DEFAULT_DESCRIPTION);
    };
  }, [title, description, image, path, type, jsonLdText, noindex, pending]);
}
