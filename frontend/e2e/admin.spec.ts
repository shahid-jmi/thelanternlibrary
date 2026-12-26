import { expect, test } from '@playwright/test';
import { api, fixtures, isolate, unique } from './helpers';

test.beforeEach(async ({ page }) => {
  await isolate(page);
});

test('an admin signs in and moves an order to packed', async ({ page }) => {
  // An order to work on, placed straight through the e2e API.
  const book = (await (await page.request.get(`${api}/books/${fixtures.book.slug}`)).json()) as {
    _id: string;
  };
  const placed = await page.request.post(`${api}/orders`, {
    headers: { 'Idempotency-Key': `e2e-admin-${unique()}-order` },
    data: {
      items: [{ itemType: 'book', itemId: book._id, quantity: 1 }],
      customerName: 'Asha Test',
      customerPhone: '+91-9876543210',
      customerEmail: `asha-${unique()}@test.local`,
      addressLine: 'House 4',
      locality: 'Rajbagh',
      city: 'Srinagar',
      state: 'Jammu and Kashmir',
      pincode: '190001',
      paymentPlan: 'cod',
    },
  });
  expect(placed.status()).toBe(201);
  const { orderNumber } = (await placed.json()) as { orderNumber: string };

  await page.goto('/admin');
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill(fixtures.admin.email);
  await page.getByLabel('Password', { exact: true }).fill(fixtures.admin.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);

  await page.goto('/admin/dashboard?tab=orders');
  await page.getByPlaceholder(/Search by order number/).fill(orderNumber);
  await page.getByText(orderNumber).first().click();
  await page.getByRole('button', { name: 'Mark packed' }).first().click();
  await expect(page.getByText('Packed').first()).toBeVisible();
});
