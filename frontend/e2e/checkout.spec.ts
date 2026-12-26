import { expect, test } from '@playwright/test';
import { addBookToCart, fillAddress, isolate, unique } from './helpers';

test.beforeEach(async ({ page }) => {
  await isolate(page);
});

test('a guest places a cash-on-delivery order', async ({ page }) => {
  await addBookToCart(page);
  await page.goto('/checkout');
  await fillAddress(page, `guest-${unique()}@test.local`);
  // The radio itself is visually hidden; its card is what people click.
  await page.getByText(/^Cash on delivery \(/).click();
  await expect(page.getByRole('radio', { name: /Cash on delivery/ })).toBeChecked();
  await page.getByRole('button', { name: /^Place order ·/ }).click();
  await expect(page.getByRole('heading', { name: /Thank you\. Order .* is placed/ })).toBeVisible();
  await expect(page.getByText(/^Order received\. Pay the courier/)).toBeVisible();
});

test('a guest pays online (Razorpay stubbed)', async ({ page }) => {
  await addBookToCart(page);
  await page.goto('/checkout');
  await fillAddress(page, `payer-${unique()}@test.local`);
  await expect(page.getByRole('radio', { name: /Pay online now/ })).toBeChecked();
  await page.getByRole('button', { name: /^Place order and pay/ }).click();
  await expect(page.getByRole('heading', { name: /Thank you\. Order .* is placed/ })).toBeVisible();
  await expect(page.getByText(/^Payment received\. We'll email you/)).toBeVisible();
});
