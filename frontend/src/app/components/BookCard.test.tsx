import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import BookCard from '@/app/components/BookCard';
import { CartProvider } from '@/app/cart/CartContext';
import { WishlistProvider } from '@/app/wishlist/WishlistContext';
import type { PublicBook } from '@/app/api/types';

// The genre's name comes from the admin's list, not a fixed translation.
vi.mock('@/app/api/bookOptions', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getBookOptions: vi.fn(async () => ({
    genres: [{ slug: 'fiction', name: 'Novels & stories', isActive: true }],
    languages: [{ slug: 'english', name: 'English', isActive: true }],
  })),
}));

const book: PublicBook = {
  _id: 'abc123',
  slug: 'the-alchemist',
  title: 'The Alchemist',
  description: 'A story about a shepherd boy.',
  author: 'Paulo Coelho',
  price: 15.99,
  genre: 'fiction',
  language: 'english',
  coverImage: {
    url: 'https://covers.test.example.com/a.webp',
    thumbUrl: 'https://covers.test.example.com/a-thumb.webp',
    key: null,
  },
  images: [],
  isAvailable: true,
  isFeatured: false,
  stockStatus: 'untracked',
  stockRemaining: null,
  compareAtPrice: null,
  ratingAverage: 0,
  ratingCount: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function renderCard(overrides: Partial<PublicBook> = {}) {
  return render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <CartProvider>
            <WishlistProvider>
              <BookCard book={{ ...book, ...overrides }} />
            </WishlistProvider>
          </CartProvider>
        </MemoryRouter>
      </QueryClientProvider>
    </I18nextProvider>
  );
}

describe('BookCard', () => {
  it('renders title, author, price, and a link to the book page', () => {
    renderCard();

    expect(screen.getByRole('heading', { name: 'The Alchemist' })).toBeInTheDocument();
    expect(screen.getByText('Paulo Coelho')).toBeInTheDocument();
    expect(screen.getByText('₹16')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/book/the-alchemist');
  });

  it('shows the original price crossed out and a sale badge while on sale', () => {
    renderCard({ price: 300, compareAtPrice: 400 });
    expect(screen.getByText('₹400').closest('s')).not.toBeNull();
    expect(screen.getByText('Sale')).toBeInTheDocument();
  });

  it('shows no sale when the original price is not higher', () => {
    renderCard({ price: 300, compareAtPrice: 300 });
    expect(screen.queryByText('Sale')).toBeNull();
    expect(document.querySelector('s')).toBeNull();
  });

  it('shows the cover image when available', () => {
    renderCard();
    // Cards load the small copy.
    expect(screen.getByRole('img')).toHaveAttribute('src', book.coverImage.thumbUrl);
  });

  it('shows an unavailable badge for unavailable books', () => {
    renderCard({ isAvailable: false });
    expect(screen.getAllByText(/unavailable/i).length).toBeGreaterThan(0);
  });

  it('has an Add to Cart button outside the book link', () => {
    renderCard();
    const button = screen.getByRole('button', { name: /add to cart/i });
    expect(button.closest('a')).toBeNull();
  });

  it("names the genre from the admin's list", async () => {
    renderCard();
    expect(await screen.findByText('Novels & stories')).toBeInTheDocument();
  });
});
