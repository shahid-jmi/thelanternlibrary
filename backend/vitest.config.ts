import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['src/test/setup.ts'],
    // Tests turn Razorpay on themselves; keys in a local .env must not make
    // every order pay-first. (dotenv never overrides variables already set.)
    env: { RAZORPAY_KEY_ID: '', RAZORPAY_KEY_SECRET: '', RAZORPAY_WEBHOOK_SECRET: '' },
    hookTimeout: 120_000,
    testTimeout: 30_000,
  },
});
