// @vitest-environment node
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { onRequest } from '../../../functions/_middleware';
import { REPORT_ONLY_CSP, SECURITY_HEADERS, THEME_SCRIPT_HASH } from '@/app/lib/securityHeaders';

const root = path.resolve(__dirname, '../../..');

describe('security headers', () => {
  it('enforces no framing and HSTS for this host only', () => {
    expect(SECURITY_HEADERS['X-Frame-Options']).toBe('DENY');
    expect(SECURITY_HEADERS['Content-Security-Policy']).toBe("frame-ancestors 'none'");
    expect(SECURITY_HEADERS['Strict-Transport-Security']).toBe('max-age=31536000');
    expect(SECURITY_HEADERS['Strict-Transport-Security']).not.toMatch(/includeSubDomains|preload/);
  });

  it('keeps the rest of the policy in report-only mode', () => {
    expect(REPORT_ONLY_CSP).toMatch(/default-src 'self'/);
    expect(REPORT_ONLY_CSP).toMatch(/object-src 'none'/);
    expect(REPORT_ONLY_CSP).toContain('https://checkout.razorpay.com');
    expect(REPORT_ONLY_CSP).toContain('https://accounts.google.com/gsi/client');
    expect(REPORT_ONLY_CSP).not.toMatch(/'unsafe-eval'/);
    expect(REPORT_ONLY_CSP.match(/script-src[^;]*/)?.[0]).not.toContain("'unsafe-inline'");
  });

  it('lets the browser send error reports to Sentry', () => {
    const connect = REPORT_ONLY_CSP.match(/connect-src[^;]*/)![0];
    expect(connect).toContain('https://*.ingest.sentry.io');
    expect(connect).toContain('https://*.ingest.us.sentry.io');
    expect(connect).toContain('https://*.ingest.de.sentry.io');
  });

  it("allows index.html's inline theme script by its current hash", () => {
    const html = readFileSync(path.join(root, 'index.html'), 'utf8');
    const inline = /<script>([\s\S]*?)<\/script>/.exec(html)![1]!;
    const hash = createHash('sha256').update(inline).digest('base64');
    expect(THEME_SCRIPT_HASH).toBe(`'sha256-${hash}'`);
  });

  it('public/_headers says the same as the module', () => {
    const file = readFileSync(path.join(root, 'public/_headers'), 'utf8');
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(file).toContain(`  ${name}: ${value}\n`);
    }
  });

  it('the Pages middleware adds them to every page it serves', async () => {
    const next = vi
      .fn()
      .mockResolvedValue(
        new Response('<html></html>', { headers: { 'content-type': 'text/html' } })
      );
    const response = await onRequest({
      request: new Request('https://shop.test/robots.txt'),
      env: { VITE_API_URL: 'https://api.test/api/v1' },
      next,
    });
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(response.headers.get(name)).toBe(value);
    }
    const page = await onRequest({
      request: new Request('https://shop.test/logo.png'),
      env: { VITE_API_URL: 'https://api.test/api/v1' },
      next,
    });
    expect(page.headers.get('X-Frame-Options')).toBe('DENY');
  });
});
