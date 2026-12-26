import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { I18nextProvider } from 'react-i18next';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n, { loadAdminTranslations } from '@/i18n';
import type { AdminCoupon, AdminGiftCard } from '@/app/api/types';

// Gift cards and coupons are money: only super admins get the buttons that
// issue, resend, switch off, add, edit or delete them.
const auth = vi.hoisted(() => ({ isSuperAdmin: false }));
vi.mock('@/app/auth/AuthContext', () => ({ useAuth: () => auth }));

const card: AdminGiftCard = {
  _id: 'card-1',
  code: 'GIFT-****-M9XR',
  initialValue: 1000,
  balance: 1000,
  recipientName: 'Asha',
  recipientEmail: 'asha@test.com',
  senderName: '',
  message: '',
  expiresAt: '2099-01-01T00:00:00.000Z',
  isActive: true,
  issuedByEmail: null,
  sale: null,
  redemptions: [],
  createdAt: '2026-01-01T00:00:00.000Z',
};
const coupon = {
  _id: 'coupon-1',
  code: 'EID10',
  description: '',
  discountType: 'percent',
  value: 10,
  maxDiscount: null,
  minSubtotal: null,
  startsAt: null,
  endsAt: null,
  usageLimit: null,
  oncePerCustomer: false,
  isActive: true,
  usedCount: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
} as AdminCoupon;

vi.mock('@/app/api/giftCards', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getGiftCards: vi.fn(async () => ({ items: [card], total: 1, page: 1, pageSize: 25 })),
}));
vi.mock('@/app/api/coupons', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getAdminCoupons: vi.fn(async () => ({ items: [coupon], total: 1, page: 1, pageSize: 25 })),
}));

import GiftCardsPanel from '@/app/components/admin/GiftCardsPanel';
import CouponsPanel from '@/app/components/admin/CouponsPanel';

const renderPanel = (panel: React.ReactNode) =>
  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>{panel}</MemoryRouter>
      </QueryClientProvider>
    </I18nextProvider>
  );

beforeEach(async () => {
  await i18n.changeLanguage('en');
  await loadAdminTranslations();
});

describe('gift cards panel', () => {
  it('shows a normal admin the cards but none of the buttons', async () => {
    auth.isSuperAdmin = false;
    renderPanel(<GiftCardsPanel />);
    expect(await screen.findByText(/GIFT-\*\*\*\*-M9XR/)).toBeTruthy();
    expect(screen.queryByText('Issue gift card')).toBeNull();
    expect(screen.queryByText('Resend email')).toBeNull();
    expect(screen.queryByText('Switch off')).toBeNull();
  });

  it('gives a super admin the buttons', async () => {
    auth.isSuperAdmin = true;
    renderPanel(<GiftCardsPanel />);
    expect(await screen.findByText('Resend email')).toBeTruthy();
    expect(screen.getByText('Issue gift card')).toBeTruthy();
    expect(screen.getByText('Switch off')).toBeTruthy();
  });
});

describe('coupons panel', () => {
  it('hides add, edit and delete from a normal admin', async () => {
    auth.isSuperAdmin = false;
    renderPanel(<CouponsPanel />);
    expect(await screen.findByText('EID10')).toBeTruthy();
    expect(screen.queryByText('Add coupon')).toBeNull();
    expect(screen.queryByRole('button', { name: /delete/i })).toBeNull();
  });

  it('shows them to a super admin', async () => {
    auth.isSuperAdmin = true;
    renderPanel(<CouponsPanel />);
    expect(await screen.findByText('EID10')).toBeTruthy();
    expect(screen.getByText('Add coupon')).toBeTruthy();
    expect(screen.getByRole('button', { name: /delete/i })).toBeTruthy();
  });
});
