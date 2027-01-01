import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import type { CustomerWelcomeOffer, WelcomeOfferTerms } from '@/app/api/types';
import WelcomeOfferPopup from '@/app/components/WelcomeOfferPopup';
import WelcomeOfferCard from '@/app/cart/WelcomeOfferCard';
import { welcomeOfferPending, welcomeOfferSeen } from '@/app/lib/welcomeOffer';

// A welcome for new readers: signed in, first order only.
const FIRST_LIGHT: WelcomeOfferTerms = {
  id: 'c1',
  description: 'First Light: our welcome to new readers',
  discountType: 'percent',
  value: 10,
  maxDiscount: 300,
  minSubtotal: null,
  endsAt: null,
  firstOrderOnly: true,
  signedInOnly: true,
  code: null,
};
// An offer for everyone, with its code.
const EID: WelcomeOfferTerms = {
  ...FIRST_LIGHT,
  id: 'c2',
  description: 'Eid Mubarak',
  value: 15,
  maxDiscount: null,
  firstOrderOnly: false,
  signedInOnly: false,
  code: 'EID15',
};

const state = vi.hoisted(() => ({
  terms: null as WelcomeOfferTerms | null,
  signedIn: false,
  mine: undefined as CustomerWelcomeOffer | undefined,
}));
vi.mock('@/app/queries/orders', () => ({
  useWelcomeOfferTerms: () => state.terms,
  useMyWelcomeOffer: () => ({ data: state.signedIn ? state.mine : undefined }),
}));
vi.mock('@/app/auth/CustomerContext', () => ({
  useCustomer: () => ({ isSignedIn: state.signedIn, isLoading: false }),
}));

const renderAt = (path: string, ui = <WelcomeOfferPopup />) =>
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </I18nextProvider>
  );

const dialog = (name: string) => screen.queryByRole('dialog', { name });

beforeEach(async () => {
  await i18n.changeLanguage('en');
  localStorage.clear();
  vi.useFakeTimers();
  Object.assign(state, { terms: FIRST_LIGHT, signedIn: false, mine: undefined });
});

afterEach(() => {
  vi.useRealTimers();
});

const wait = () => act(() => vi.advanceTimersByTime(2000));

describe('offer popup', () => {
  it('headlines the description and asks a visitor to sign up, once per offer', () => {
    const { unmount } = renderAt('/catalog');
    expect(dialog(FIRST_LIGHT.description)).toBeNull();
    wait();
    expect(dialog(FIRST_LIGHT.description)).not.toBeNull();
    expect(screen.getByText('First order only · Up to ₹300 off')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create account' })).toHaveAttribute(
      'href',
      '/account/register?next=%2Fcatalog'
    );
    expect(welcomeOfferSeen('c1')).toBe(true);

    // Going to sign in remembers to say the offer is ready afterwards.
    fireEvent.click(screen.getByRole('link', { name: 'Sign in' }));
    expect(welcomeOfferPending()).toBe(true);
    unmount();

    const again = renderAt('/catalog');
    wait();
    expect(dialog(FIRST_LIGHT.description)).toBeNull();
    again.unmount();

    // A new offer shows even though the last one was seen.
    state.terms = EID;
    renderAt('/catalog');
    wait();
    expect(dialog('Eid Mubarak')).not.toBeNull();
  });

  it('gives the code for an offer anyone can use', () => {
    state.terms = EID;
    renderAt('/');
    wait();
    expect(screen.getByText('EID15')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Create account' })).toBeNull();
  });

  it('shows a signed-in customer the offer their next order can have', () => {
    Object.assign(state, {
      signedIn: true,
      mine: { eligible: true, offer: { ...FIRST_LIGHT, code: 'FIRSTLIGHT' } },
    });
    renderAt('/');
    wait();
    expect(dialog(FIRST_LIGHT.description)).not.toBeNull();
    expect(screen.getByText('FIRSTLIGHT')).toBeInTheDocument();
  });

  it('stays away from checkout, and when there is nothing to show', () => {
    const { unmount } = renderAt('/checkout');
    wait();
    expect(dialog(FIRST_LIGHT.description)).toBeNull();
    unmount();

    // Signed in but already ordered: nothing for them.
    Object.assign(state, { signedIn: true, mine: { eligible: false, offer: null } });
    const second = renderAt('/');
    wait();
    expect(screen.queryByRole('dialog')).toBeNull();
    second.unmount();

    Object.assign(state, { signedIn: false, terms: null });
    renderAt('/');
    wait();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('offer at checkout', () => {
  it('asks a guest to sign in for a signed-in-only offer, coming back to checkout', () => {
    renderAt('/checkout', <WelcomeOfferCard appliedCode="" onApply={() => {}} />);
    expect(screen.getByText(FIRST_LIGHT.description)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'sign in' })).toHaveAttribute(
      'href',
      '/account/login?next=%2Fcheckout'
    );
  });

  it('lets a guest apply an offer anyone can use', () => {
    state.terms = EID;
    const onApply = vi.fn();
    renderAt('/checkout', <WelcomeOfferCard appliedCode="" onApply={onApply} />);
    expect(onApply).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(onApply).toHaveBeenCalledWith('EID15');
  });

  it('applies the code once for a signed-in customer, and offers it back if removed', () => {
    Object.assign(state, {
      signedIn: true,
      mine: { eligible: true, offer: { ...FIRST_LIGHT, code: 'FIRSTLIGHT' } },
    });
    const onApply = vi.fn();
    const { rerender } = renderAt(
      '/checkout',
      <WelcomeOfferCard appliedCode="" onApply={onApply} />
    );
    expect(onApply).toHaveBeenCalledWith('FIRSTLIGHT');

    rerender(
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={['/checkout']}>
          <WelcomeOfferCard appliedCode="" onApply={onApply} />
        </MemoryRouter>
      </I18nextProvider>
    );
    // Taken off by the customer: not forced back on.
    expect(onApply).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(onApply).toHaveBeenCalledTimes(2);
  });

  it('shows nothing to someone whose order cannot have it', () => {
    Object.assign(state, { signedIn: true, mine: { eligible: false, offer: null } });
    const { container } = renderAt(
      '/checkout',
      <WelcomeOfferCard appliedCode="" onApply={() => {}} />
    );
    expect(container).toBeEmptyDOMElement();
  });
});
