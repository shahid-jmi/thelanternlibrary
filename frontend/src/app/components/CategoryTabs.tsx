import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useCategories } from '@/app/queries/categories';
import { ShelfTabs } from '@/app/components/ShelfLayout';

/** The list settings both keepsake pages share, carried from one shelf to the next. */
const CARRIED = ['q', 'stock', 'sort'] as const;

/**
 * The keepsake categories as tabs, on /keepsakes and on every category page.
 * Each category has one page (/category/:slug), so each tab is a link there
 * and "All" links back to /keepsakes, keeping the search, stock and sort.
 */
export default function CategoryTabs({ current }: { current: string }) {
  const { t, i18n } = useTranslation();
  const [params] = useSearchParams();
  const categories = useCategories(i18n.language).data ?? [];
  if (categories.length < 2) return null;

  const hrefFor = (slug: string) => {
    const carried = new URLSearchParams();
    for (const key of CARRIED) {
      const value = params.get(key);
      if (value) carried.set(key, value);
    }
    const query = carried.toString();
    const path = slug ? `/category/${slug}` : '/keepsakes';
    return query ? `${path}?${query}` : path;
  };

  return (
    <ShelfTabs
      label={t('keepsakes.categoriesLabel')}
      allLabel={t('keepsakes.allCategories')}
      backLabel={t('keepsakes.scrollBack')}
      forwardLabel={t('keepsakes.scrollForward')}
      // The tagline says what the thing is ("Phone covers"); the name alone is
      // poetic. The category page heads with both.
      options={categories.map((item) => ({ value: item.slug, label: item.tagline || item.name }))}
      value={current}
      hrefFor={hrefFor}
    />
  );
}
