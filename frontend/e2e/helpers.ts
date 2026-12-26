import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

export const fixtures = JSON.parse(
  readFileSync(new URL('./fixtures.json', import.meta.url), 'utf8')
) as {
  apiPort: number;
  hookPort: number;
  webPort: number;
  admin: { email: string; password: string };
  book: { slug: string; title: string; price: number };
};

export const api = `http://localhost:${fixtures.apiPort}/api/v1`;
export const hooks = `http://127.0.0.1:${fixtures.hookPort}`;

const LOCAL = /^(http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/|data:|blob:)/;

/**
 * Keeps the page on this machine: anything not local is answered here, so no
 * test ever reaches a real service. Razorpay's checkout script is replaced by
 * a stand-in that "pays" at once with a signature from the e2e backend.
 */
export async function isolate(page: Page): Promise<void> {
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    if (LOCAL.test(url)) return route.continue();
    if (url === 'https://checkout.razorpay.com/v1/checkout.js') {
      return route.fulfill({
        contentType: 'text/javascript',
        body: `
          window.Razorpay = class {
            constructor(options) { this.options = options; }
            on() {}
            async open() {
              const proof = await fetch('${hooks}/sign?order=' + encodeURIComponent(this.options.order_id)).then((r) => r.json());
              this.options.handler(proof);
            }
          };`,
      });
    }
    return route.fulfill({ status: 204, body: '' });
  });
}

/** Puts the test book in the cart from its own page. */
export async function addBookToCart(page: Page): Promise<void> {
  await page.goto(`/book/${fixtures.book.slug}`);
  await expect(page.getByRole('heading', { name: fixtures.book.title }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Add to cart' }).first().click();
}

export const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

/** Fills the checkout's delivery details. */
export async function fillAddress(page: Page, email: string): Promise<void> {
  await page.getByLabel('Full name').fill('Mehak Test');
  await page.getByLabel('Phone number').fill('9876543210');
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill(email);
  await page.getByLabel('Street address').fill('House 12, Lane 3');
  await page.getByLabel('Locality / area').fill('Rajbagh');
  await page.getByLabel('City / district').fill('Srinagar');
  await page.getByLabel('State', { exact: true }).selectOption({ label: 'Jammu and Kashmir' });
  await page.getByLabel('Pincode').fill('190001');
}
