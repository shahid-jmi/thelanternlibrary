import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useCategories } from '@/app/queries/categories';
import Reveal from '@/app/components/Reveal';
import { Eyebrow } from '@/app/components/ui';

const ROMAN: [number, string][] = [
  [10, 'x'],
  [9, 'ix'],
  [5, 'v'],
  [4, 'iv'],
  [1, 'i'],
];

function toRoman(value: number): string {
  let rest = value;
  let out = '';
  for (const [amount, numeral] of ROMAN) {
    while (rest >= amount) {
      out += numeral;
      rest -= amount;
    }
  }
  return out;
}

interface Entry {
  key: string;
  to: string;
  name: string;
  note: string | null;
}

/**
 * Everything the shop offers, set like the contents page of a book: books
 * first, then each live product category with its tagline. Reads the same
 * admin-managed categories as the homepage "What We Offer" grid, so the two
 * never drift apart.
 */
export default function ContentsSection() {
  const { t, i18n } = useTranslation();
  const { data: categories = [] } = useCategories(i18n.language);

  const entries: Entry[] = [
    {
      key: 'books',
      to: '/catalog',
      name: t('aboutPage.contents.books'),
      note: t('aboutPage.contents.booksNote'),
    },
    ...categories.map((category) => ({
      key: category._id,
      to: `/category/${category.slug}`,
      name: category.name,
      note: category.tagline,
    })),
  ];

  return (
    <section className="border-t border-border/60 py-20 lg:py-28">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="mb-14 text-center">
            <Eyebrow className="mb-4">{t('aboutPage.contents.eyebrow')}</Eyebrow>
            <h2 className="mx-auto max-w-2xl text-4xl leading-tight tracking-snug sm:text-5xl">
              {t('aboutPage.contents.title')}
            </h2>
            <p className="mx-auto mt-5 max-w-md text-[17px] italic leading-8 opacity-70">
              {t('aboutPage.contents.intro')}
            </p>
          </div>
        </Reveal>

        <ol>
          {entries.map((entry, index) => (
            <li key={entry.key}>
              <Reveal delay={Math.min(index, 8) * 50}>
                <Link
                  to={entry.to}
                  className="group grid grid-cols-[2.75rem_1fr] items-baseline gap-x-3 border-b border-border/50 py-5 transition sm:grid-cols-[3.5rem_1fr] sm:gap-x-4"
                >
                  <span
                    aria-hidden="true"
                    className="text-lg italic text-accent transition group-hover:text-ember"
                  >
                    {toRoman(index + 1)}.
                  </span>
                  <span className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
                    <span className="text-xl leading-snug transition group-hover:text-ember sm:shrink-0 sm:text-2xl">
                      {entry.name}
                    </span>
                    {/* Dotted leader, as between a chapter title and its page number. */}
                    <span
                      aria-hidden="true"
                      className="hidden min-w-8 flex-1 translate-y-[-0.3em] border-b-2 border-dotted border-border transition group-hover:border-ember/50 sm:block"
                    />
                    {entry.note && (
                      <span className="text-[15px] italic opacity-65 sm:shrink-0 sm:text-end sm:text-base">
                        {entry.note}
                      </span>
                    )}
                  </span>
                </Link>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
