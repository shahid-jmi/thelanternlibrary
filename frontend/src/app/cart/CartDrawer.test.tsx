import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import { CartProvider } from '@/app/cart/CartContext';
import AddToCartButton from '@/app/cart/AddToCartButton';
import CartDrawer from '@/app/cart/CartDrawer';
import { WishlistProvider } from '@/app/wishlist/WishlistContext';

// No server here: the drawer falls back to the cart's own price snapshot.
vi.mock('@/app/queries/orders', () => ({
  useOrderQuote: () => ({ data: undefined, isFetching: false }),
  // No free-delivery threshold: the drawer shows its plain delivery note.
  usePublicSettings: () => ({ data: undefined }),
}));

const postcard = {
  itemType: 'product' as const,
  itemId: 'p1',
  title: 'Dal Lake Postcard',
  subtitle: 'Postcards',
  price: 120,
  coverImageUrl: null,
  isAvailable: true,
  stockStatus: 'untracked' as const,
};

function renderShop(path = '/') {
  return render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[path]}>
        <WishlistProvider>
          <CartProvider>
            <AddToCartButton item={postcard} />
            <CartDrawer />
          </CartProvider>
        </WishlistProvider>
      </MemoryRouter>
    </I18nextProvider>
  );
}

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('en');
});

describe('CartDrawer', () => {
  it('starts closed', () => {
    renderShop();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('adding keeps the drawer closed; the in-cart button opens it', async () => {
    const user = userEvent.setup();
    renderShop();

    await user.click(screen.getByRole('button', { name: /add to cart/i }));
    // Added with a toast (see AddToCartButton), not by sliding the drawer open.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /in cart/i }));
    const drawer = screen.getByRole('dialog', { name: /your cart/i });
    expect(drawer).toHaveTextContent('Dal Lake Postcard');
    expect(screen.getByRole('link', { name: /view cart/i })).toHaveAttribute('href', '/cart');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('removes an item from inside the drawer', async () => {
    const user = userEvent.setup();
    renderShop();
    await user.click(screen.getByRole('button', { name: /add to cart/i }));
    await user.click(screen.getByRole('button', { name: /in cart/i }));

    await user.click(
      screen.getByRole('button', { name: /remove dal lake postcard from your cart/i })
    );
    expect(screen.getByRole('dialog')).toHaveTextContent('Your cart is empty');
  });

  it('closes when a link inside it points at the page already open', async () => {
    const user = userEvent.setup();
    // On the postcard's own page: its link in the drawer changes nothing in
    // the path, so only the click itself can close the drawer.
    renderShop('/product/p1');
    await user.click(screen.getByRole('button', { name: /add to cart/i }));
    await user.click(screen.getByRole('button', { name: /in cart/i }));

    await user.click(screen.getByRole('link', { name: 'Dal Lake Postcard' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
