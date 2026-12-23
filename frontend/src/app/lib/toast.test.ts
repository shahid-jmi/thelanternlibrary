import { describe, expect, it, vi } from 'vitest';
import type { Mutation } from '@tanstack/react-query';

const success = vi.fn();
vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), {
    success: (m: string, options?: unknown) => success(m, options),
  }),
}));
vi.mock('@/i18n', () => ({ default: { t: (key: string) => `t:${key}` } }));

const { toastMutationSuccess, firstTimeThisSession } = await import('./toast');

const withMeta = (meta?: unknown) => ({ meta }) as unknown as Mutation<unknown, unknown, unknown>;

describe('toastMutationSuccess', () => {
  it('shows a fixed message', () => {
    success.mockClear();
    toastMutationSuccess(undefined, withMeta({ toast: 'toast.bookDeleted' }));
    expect(success).toHaveBeenCalledWith('t:toast.bookDeleted', undefined);
  });

  it('picks the message from the variables', () => {
    success.mockClear();
    const toast = (v: { id?: string }) => (v.id ? 'toast.bookUpdated' : 'toast.bookAdded');
    toastMutationSuccess({}, withMeta({ toast }));
    toastMutationSuccess({ id: '1' }, withMeta({ toast }));
    expect(success.mock.calls.map(([message]) => message)).toEqual([
      't:toast.bookAdded',
      't:toast.bookUpdated',
    ]);
  });

  it('sends admin results to the admin toaster', () => {
    success.mockClear();
    window.history.pushState({}, '', '/admin/dashboard');
    toastMutationSuccess(undefined, withMeta({ toast: 'toast.bookDeleted' }));
    window.history.pushState({}, '', '/');
    expect(success).toHaveBeenCalledWith('t:toast.bookDeleted', { toasterId: 'admin' });
  });

  it('stays quiet without a message', () => {
    success.mockClear();
    toastMutationSuccess(undefined, withMeta());
    toastMutationSuccess(undefined, withMeta({ toast: () => null }));
    expect(success).not.toHaveBeenCalled();
  });
});

describe('firstTimeThisSession', () => {
  it('is true once per name, then false', () => {
    sessionStorage.clear();
    expect(firstTimeThisSession('added-to-cart')).toBe(true);
    expect(firstTimeThisSession('added-to-cart')).toBe(false);
    expect(firstTimeThisSession('added-to-wishlist')).toBe(true);
  });

  it('stays true when storage is blocked', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(firstTimeThisSession('added-to-cart')).toBe(true);
    expect(firstTimeThisSession('added-to-cart')).toBe(true);
    spy.mockRestore();
  });
});
