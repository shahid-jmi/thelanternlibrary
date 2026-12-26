import { afterEach, describe, expect, it, vi } from 'vitest';

// Trusting more proxies than there are lets clients fake their IP with
// X-Forwarded-For, so nothing is trusted unless TRUST_PROXY says so.
const load = async (vars: Record<string, string | undefined>) => {
  vi.resetModules();
  for (const [name, value] of Object.entries(vars)) vi.stubEnv(name, value);
  return (await import('./env.js')).default;
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('TRUST_PROXY', () => {
  it('trusts no proxy in production when it is not set', async () => {
    const env = await load({
      NODE_ENV: 'production',
      CORS_ORIGIN: 'https://shop.example',
      TRUST_PROXY: undefined,
      AWS_LAMBDA_FUNCTION_NAME: undefined,
    });
    expect(env.trustProxy).toBe(0);
  });

  it('uses the number it is given', async () => {
    const env = await load({ TRUST_PROXY: '1' });
    expect(env.trustProxy).toBe(1);
  });
});
