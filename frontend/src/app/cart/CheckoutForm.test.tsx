import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { I18nextProvider } from 'react-i18next';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n';
import type { CustomerAddress } from '@/app/api/types';

const customerState: {
  customer: null | { email: string; name: string; phone: string; addresses: CustomerAddress[] };
} = { customer: null };

vi.mock('@/app/auth/CustomerContext', () => ({
  useCustomer: () => ({
    customer: customerState.customer,
    isSignedIn: Boolean(customerState.customer),
    setCustomer: vi.fn(),
  }),
}));
vi.mock('@/app/cart/CartContext', () => ({
  useCart: () => ({ orderLines: [], clear: vi.fn() }),
}));
vi.mock('@/app/queries/orders', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useCreateOrder: () => ({ mutateAsync: vi.fn(), isPending: false }),
  usePublicSettings: () => ({ data: undefined }),
}));

import CheckoutForm from '@/app/cart/CheckoutForm';
import { CHECKOUT_DRAFT_KEY } from '@/app/cart/checkoutDraft';

const renderForm = () =>
  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <CheckoutForm
            quote={undefined}
            country="IN"
            onCountryChange={vi.fn()}
            onStateChange={vi.fn()}
            paymentPlan="prepaid"
            onPaymentPlanChange={vi.fn()}
            deliverySpeed="standard"
            onDeliverySpeedChange={vi.fn()}
            giftWrap={false}
            onGiftWrapChange={vi.fn()}
            onlinePayments
            onPlaced={vi.fn()}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </I18nextProvider>
  );

const home: CustomerAddress = {
  _id: 'a1',
  label: 'Home',
  name: 'Zoya Mir',
  phone: '9876543210',
  altPhone: '',
  addressLine: '12 Boulevard Road',
  locality: 'Rajbagh',
  city: 'Srinagar',
  state: 'Jammu and Kashmir',
  pincode: '190008',
  country: 'IN',
  isDefault: true,
};

beforeEach(async () => {
  await i18n.changeLanguage('en');
  sessionStorage.clear();
  customerState.customer = null;
});

afterEach(() => {
  sessionStorage.clear();
});

describe('checkout: details kept for the tab', () => {
  it('brings back what a guest typed after leaving the page', async () => {
    const user = userEvent.setup();
    const first = renderForm();
    const field = (id: string) => first.container.querySelector(`#${id}`) as HTMLInputElement;
    await user.type(field('order-name'), 'Zoya Mir');
    await user.type(field('order-address-line'), '12 Boulevard Road');
    first.unmount();

    const second = renderForm();
    const again = (id: string) => second.container.querySelector(`#${id}`) as HTMLInputElement;
    expect(again('order-name')).toHaveValue('Zoya Mir');
    expect(again('order-address-line')).toHaveValue('12 Boulevard Road');
    expect(sessionStorage.getItem(CHECKOUT_DRAFT_KEY)).toContain('Zoya Mir');
  });
});

describe('checkout: a saved address', () => {
  it('shows short, and opens its fields on Edit', async () => {
    customerState.customer = {
      email: 'zoya@example.com',
      name: 'Zoya Mir',
      phone: '9876543210',
      addresses: [home],
    };
    const user = userEvent.setup();
    const { container } = renderForm();

    expect(screen.getByText(i18n.t('checkout.deliveringTo'))).toBeInTheDocument();
    expect(screen.getByText('12 Boulevard Road, Rajbagh, Srinagar')).toBeInTheDocument();
    expect(container.querySelector('#order-address-line')).toBeNull();

    await user.click(screen.getByRole('button', { name: i18n.t('checkout.editAddress') }));
    expect(container.querySelector('#order-address-line')).toHaveValue('12 Boulevard Road');
  });
});
