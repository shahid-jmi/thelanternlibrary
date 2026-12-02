import { describe, expect, it, vi } from 'vitest';
import type { Mutation } from '@tanstack/react-query';

const success = vi.fn();
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: (m: string) => success(m) }) }));
vi.mock('@/i18n', () => ({ default: { t: (key: string) => `t:${key}` } }));

const { toastMutationSuccess } = await import('./toast');

const withMeta = (meta?: unknown) => ({ meta }) as unknown as Mutation<unknown, unknown, unknown>;

describe('toastMutationSuccess', () => {
  it('shows a fixed message', () => {
    success.mockClear();
    toastMutationSuccess(undefined, withMeta({ toast: 'toast.bookDeleted' }));
    expect(success).toHaveBeenCalledWith('t:toast.bookDeleted');
  });

  it('picks the message from the variables', () => {
    success.mockClear();
    const toast = (v: { id?: string }) => (v.id ? 'toast.bookUpdated' : 'toast.bookAdded');
    toastMutationSuccess({}, withMeta({ toast }));
    toastMutationSuccess({ id: '1' }, withMeta({ toast }));
    expect(success.mock.calls).toEqual([['t:toast.bookAdded'], ['t:toast.bookUpdated']]);
  });

  it('stays quiet without a message', () => {
    success.mockClear();
    toastMutationSuccess(undefined, withMeta());
    toastMutationSuccess(undefined, withMeta({ toast: () => null }));
    expect(success).not.toHaveBeenCalled();
  });
});
