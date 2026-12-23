import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import { MobileProductsMenu, ProductsMenu } from '@/app/components/ProductsMenu';
import GiftCardBanner from '@/app/pages/home/GiftCardBanner';

const sale = vi.hoisted(() => ({ on: true }));
vi.mock('@/app/queries/orders', () => ({ useGiftCardsOnSale: () => sale.on }));
vi.mock('@/app/queries/categories', () => ({
  useCategories: () => ({ data: [], isPending: false, isError: false }),
}));
// The fade-in wrapper isn't under test and needs browser APIs jsdom lacks.
vi.mock('@/app/components/Reveal', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

const entryPoints = {
  'Products menu': <ProductsMenu linkClass={() => ''} />,
  'phone menu': <MobileProductsMenu linkClass={() => ''} onNavigate={() => {}} />,
  'homepage banner': <GiftCardBanner />,
};

function giftCardLink(name: keyof typeof entryPoints) {
  const { container } = render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>{entryPoints[name]}</MemoryRouter>
    </I18nextProvider>
  );
  const toggle = screen.queryByRole('button');
  if (toggle) fireEvent.click(toggle);
  return container.querySelector('a[href="/gift-cards"]');
}

describe.each(Object.keys(entryPoints) as (keyof typeof entryPoints)[])(
  'gift card link in the %s',
  (name) => {
    beforeEach(() => {
      sale.on = true;
    });

    it('shows while gift cards are on sale', () => {
      expect(giftCardLink(name)).toBeInTheDocument();
    });

    it('is hidden when they are not', () => {
      sale.on = false;
      expect(giftCardLink(name)).toBeNull();
    });
  }
);
