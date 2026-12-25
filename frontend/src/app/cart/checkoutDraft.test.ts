import { afterEach, describe, expect, it } from 'vitest';
import { clearCustomerToken, setCustomerToken } from '@/app/auth/customerStorage';
import {
  CHECKOUT_DRAFT_KEY,
  clearCheckoutDraft,
  readCheckoutDraft,
  writeCheckoutDraft,
} from '@/app/cart/checkoutDraft';

const mehak = { name: 'Mehak Shafi', phone: '9876543210', email: 'mehak@test.com' };

afterEach(() => {
  clearCustomerToken();
  clearCheckoutDraft();
});

describe('checkout draft', () => {
  it('comes back for the same shopper', () => {
    setCustomerToken('token-account-a');
    writeCheckoutDraft(mehak);
    expect(readCheckoutDraft()).toEqual(mehak);
  });

  it("is never shown to another account, and is dropped once they've looked", () => {
    setCustomerToken('token-account-a');
    writeCheckoutDraft(mehak);
    setCustomerToken('token-account-b');
    expect(readCheckoutDraft()).toBeNull();
    expect(sessionStorage.getItem(CHECKOUT_DRAFT_KEY)).toBeNull();
  });

  it('is never shown to a guest after the account signs out', () => {
    setCustomerToken('token-account-a');
    writeCheckoutDraft(mehak);
    clearCustomerToken();
    expect(readCheckoutDraft()).toBeNull();
  });

  it('carries a guest’s typing on when they sign in partway through checkout', () => {
    writeCheckoutDraft(mehak);
    setCustomerToken('token-account-a');
    expect(readCheckoutDraft()).toEqual(mehak);
  });

  it('keeps no copy of the sign-in token', () => {
    setCustomerToken('token-account-a');
    writeCheckoutDraft(mehak);
    expect(sessionStorage.getItem(CHECKOUT_DRAFT_KEY)).not.toContain('token-account-a');
  });
});
