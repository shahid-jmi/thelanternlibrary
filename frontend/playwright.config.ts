import { readFileSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// End-to-end tests: the real website in a real browser against the e2e
// backend (backend/src/scripts/e2eServer.ts: an in-memory database, Razorpay
// stubbed, no real email). Both servers are started here, on this machine.
//
// Never against production, or any real site: the base URL is always
// localhost, and the e2e backend refuses to start near production.
//
//   npm run e2e
const fixtures = JSON.parse(
  readFileSync(new URL('./e2e/fixtures.json', import.meta.url), 'utf8')
) as {
  apiPort: number;
  webPort: number;
};
const baseURL = `http://localhost:${fixtures.webPort}`;
if (!/^http:\/\/localhost:\d+$/.test(baseURL)) {
  throw new Error('The e2e tests only ever run against localhost.');
}

export default defineConfig({
  testDir: './e2e',
  // One worker: the tests share one small database and its stock.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    // Only local hosts; anything else (Google, Instagram, fonts) is blocked
    // in the tests themselves, so nothing reaches a real service.
    serviceWorkers: 'block',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npm --prefix ../backend run e2e:server',
      url: `http://127.0.0.1:${fixtures.apiPort}/health`,
      timeout: 120_000,
      reuseExistingServer: false,
    },
    {
      command: `npx vite --port ${fixtures.webPort} --strictPort`,
      url: baseURL,
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        // Process values win over .env files in Vite: point the site at the
        // e2e backend, and switch off the outside sign-in buttons.
        VITE_API_URL: `http://localhost:${fixtures.apiPort}/api/v1`,
        VITE_GOOGLE_CLIENT_ID: '',
        VITE_FACEBOOK_APP_ID: '',
        VITE_SENTRY_DSN: '',
      },
    },
  ],
});
