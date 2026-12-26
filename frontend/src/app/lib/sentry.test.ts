import { describe, expect, it, vi } from 'vitest';
import type { ErrorEvent } from '@sentry/react';
import { reportError, scrubEvent, scrubUrl, startSentry } from '@/app/lib/sentry';

describe('frontend error reports', () => {
  it('does nothing, and loads nothing, without a DSN', async () => {
    const load = vi.fn();
    expect(await startSentry(undefined, load)).toBe(false);
    expect(await startSentry('', load)).toBe(false);
    expect(load).not.toHaveBeenCalled();
    // Reporting with Sentry off is a quiet no-op.
    expect(() => reportError(new Error('x'))).not.toThrow();
  });

  it('starts with personal data collection off and the scrubber in place', async () => {
    const init = vi.fn();
    const captureException = vi.fn();
    const load = vi.fn(async () => ({ init, captureException }) as never);
    expect(await startSentry('https://key@o1.ingest.sentry.io/1', load)).toBe(true);
    const options = init.mock.calls[0]![0];
    expect(options).toMatchObject({
      dsn: 'https://key@o1.ingest.sentry.io/1',
      tracesSampleRate: 0,
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        httpBodies: [],
        urlQueryParams: false,
      },
    });
    expect(options).not.toHaveProperty('replaysSessionSampleRate');
    expect(options.beforeSend({ user: { email: 'a@b.co' } })).not.toHaveProperty('user');

    reportError(new Error('render failed'), 'at Page');
    expect(captureException).toHaveBeenCalledWith(expect.any(Error), {
      contexts: { react: { componentStack: 'at Page' } },
    });
  });

  it('removes tokens, emails and gift card codes from what it sends', () => {
    expect(scrubUrl('https://shop.test/orders/1?token=secret#x')).toBe(
      'https://shop.test/orders/1'
    );
    const event = scrubEvent({
      type: undefined,
      message: 'Failed for reader@test.com with GIFT-ABCD-WXYZ',
      user: { id: '1', email: 'reader@test.com', ip_address: '1.2.3.4' },
      extra: { body: 'secret' },
      transaction: '/reset-password?token=abc',
      request: {
        url: 'https://shop.test/reset-password?token=abc',
        headers: { Authorization: 'Bearer x' },
        cookies: { a: 'b' },
        data: { password: 'x' },
      },
      exception: { values: [{ type: 'Error', value: 'No card GIFT-ABCD-WXYZ for a@b.co' }] },
      breadcrumbs: [
        { category: 'console', message: 'token=abc' },
        { category: 'navigation', data: { from: '/a?token=1', to: '/b#t' } },
        { category: 'fetch', data: { url: 'https://api.test/orders/1?token=abc' } },
      ],
    } as ErrorEvent);

    expect(event.user).toBeUndefined();
    expect(event.extra).toBeUndefined();
    expect(event.message).toBe('Failed for [Filtered] with GIFT-****-WXYZ');
    expect(event.transaction).toBe('/reset-password');
    expect(event.request).toEqual({ url: 'https://shop.test/reset-password' });
    expect(event.exception!.values![0]!.value).toBe('No card GIFT-****-WXYZ for [Filtered]');
    expect(event.breadcrumbs).toEqual([
      { category: 'navigation', data: { from: '/a', to: '/b' } },
      { category: 'fetch', data: { url: 'https://api.test/orders/1' } },
    ]);
    expect(JSON.stringify(event)).not.toMatch(/token=|reader@|"password"|Bearer|secret/);
  });
});
