import { expect, test } from '@playwright/test';
import { hooks, isolate, unique } from './helpers';

test.beforeEach(async ({ page }) => {
  await isolate(page);
});

test('a reader signs up with the emailed code, then signs in again', async ({ page }) => {
  const email = `reader-${unique()}@test.local`;
  const password = `e2e-pass-${unique()}`;

  await page.goto('/account/register');
  await page.getByLabel('Full name').fill('Zoya Test');
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByLabel('6-digit code')).toBeVisible();
  const { code } = (await (await page.request.get(`${hooks}/code?email=${email}`)).json()) as {
    code: string;
  };
  expect(code).toMatch(/^\d{6}$/);
  await page.getByLabel('6-digit code').fill(code);
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page).toHaveURL(/\/account/);

  // Signed out (as a reader would), then back in with the password.
  await page.getByRole('button', { name: 'Sign out' }).first().click();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('lantern-customer-token')))
    .toBeNull();
  await page.goto('/account/login');
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/account(?!\/login)/);
  expect(await page.evaluate(() => localStorage.getItem('lantern-customer-token'))).toBeTruthy();
});
