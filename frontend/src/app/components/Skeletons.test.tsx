import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import ur from '@/locales/ur.json';
import en from '@/locales/en.json';
import enAdmin from '@/locales/en.admin.json';
import urAdmin from '@/locales/ur.admin.json';
import {
  BlockSkeleton,
  CardListSkeleton,
  DetailSkeleton,
  OrderDetailSkeleton,
  OrderListSkeleton,
  PageSkeleton,
  ReviewsSkeleton,
  TableSkeletonRows,
} from '@/app/components/Skeletons';
import EmptyTableRow from '@/app/components/ui/EmptyTableRow';

const NEW_KEYS = ['common.loading'] as const;
const NEW_ADMIN_KEYS = [
  'admin.empty.clearSearch',
  'admin.books.empty',
  'admin.products.empty',
  'admin.categories.empty',
] as const;

const skeletons = {
  page: <PageSkeleton />,
  detail: <DetailSkeleton label="" aspect="aspect-[4/5]" columns="" />,
  'order list': <OrderListSkeleton />,
  'order detail': <OrderDetailSkeleton />,
  reviews: <ReviewsSkeleton />,
  'card list': <CardListSkeleton className="grid" />,
  block: <BlockSkeleton />,
};

describe('skeletons', () => {
  beforeAll(() => {
    i18n.addResourceBundle('ur', 'translation', ur, true, false);
  });
  afterEach(async () => {
    await i18n.changeLanguage('en');
    document.documentElement.dir = 'ltr';
  });

  it('has every new string in English and Urdu', () => {
    for (const key of NEW_KEYS) {
      expect(en[key]).toBeTruthy();
      expect(ur[key]).toBeTruthy();
    }
    for (const key of NEW_ADMIN_KEYS) {
      expect(enAdmin[key]).toBeTruthy();
      expect(urAdmin[key]).toBeTruthy();
    }
  });

  it.each(Object.keys(skeletons) as (keyof typeof skeletons)[])(
    'the %s skeleton is announced as loading, in Urdu too',
    async (name) => {
      await i18n.changeLanguage('ur');
      document.documentElement.dir = 'rtl';
      render(<I18nextProvider i18n={i18n}>{skeletons[name]}</I18nextProvider>);
      const status = screen.getByRole('status');
      expect(status).toBeInTheDocument();
      if (name !== 'detail') expect(status).toHaveTextContent(ur['common.loading']);
    }
  );

  it('uses only direction-neutral spacing, so it mirrors in Urdu', () => {
    const { container } = render(
      <I18nextProvider i18n={i18n}>
        {Object.values(skeletons)}
        <table>
          <tbody>
            <TableSkeletonRows columns={3} />
          </tbody>
        </table>
      </I18nextProvider>
    );
    // Physical left/right classes wouldn't flip for right-to-left text.
    expect(container.innerHTML).not.toMatch(/\b(ml|mr|pl|pr|left|right)-|text-(left|right)\b/);
  });

  it('table rows announce loading once, not once per row', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <table>
          <tbody>
            <TableSkeletonRows columns={3} rows={4} />
          </tbody>
        </table>
      </I18nextProvider>
    );
    expect(screen.getAllByText(en['common.loading'])).toHaveLength(1);
  });
});

describe('EmptyTableRow', () => {
  it('shows the next step under the message', () => {
    render(
      <table>
        <tbody>
          <EmptyTableRow colSpan={2} message="Nothing yet" action={<button>Add one</button>} />
        </tbody>
      </table>
    );
    expect(screen.getByText('Nothing yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add one' })).toBeInTheDocument();
  });
});
