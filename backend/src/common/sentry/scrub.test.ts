import { describe, expect, it } from 'vitest';
import { scrubSentryEvent } from './scrub.js';

describe('scrubSentryEvent', () => {
  it('removes tokens, cookies, bodies, IPs and whole gift card codes', () => {
    const event = scrubSentryEvent({
      message: 'Spend failed for GIFT-7KQ4-M9XR',
      request: {
        url: 'https://api.test/api/v1/orders/abc?token=secret-link-token',
        query_string: 'token=secret-link-token&x=1',
        headers: {
          Authorization: 'Bearer eyJ.secret',
          Cookie: 'a=b',
          'X-Session-Token': 'eyJ.renewed',
          'User-Agent': 'Mozilla',
        },
        cookies: { a: 'b' },
        data: { password: 'hunter2', addressLine: 'House 12' },
        env: { REMOTE_ADDR: '203.0.113.9' },
      },
      user: { id: 'customer-1', ip_address: '203.0.113.9', email: 'mehak@test.com' },
      breadcrumbs: [{ data: { url: '/api/v1/orders/abc/receipt?token=secret-link-token' } }],
    });
    const text = JSON.stringify(event);
    for (const secret of [
      'secret-link-token',
      'eyJ.secret',
      'eyJ.renewed',
      'hunter2',
      'House 12',
      '203.0.113.9',
      'mehak@test.com',
      'GIFT-7KQ4-M9XR',
    ]) {
      expect(text).not.toContain(secret);
    }
    expect(text).toContain('GIFT-****-M9XR');
    expect(event.request?.headers?.['User-Agent']).toBe('Mozilla');
    expect(event.user).toEqual({ id: 'customer-1' });
  });
});
