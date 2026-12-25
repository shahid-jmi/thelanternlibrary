import { describe, expect, it } from 'vitest';
import { cartReminderEmail } from './cartReminder.email.js';

const item = {
  title: 'The Alchemist',
  price: 500,
  quantity: 2,
  coverImageUrl: null,
  personalized: false,
};

const unsubscribe = 'https://shop.test/cart-reminders/unsubscribe?token=abc-123';

describe('cartReminderEmail', () => {
  it('lists the cart with line totals, and links to the cart and the unsubscribe page', () => {
    const { html, text } = cartReminderEmail('Mehak', [item], 'The Lantern Library', unsubscribe);
    expect(text).toContain('2 × The Alchemist — ₹1,000');
    for (const part of ['Hi Mehak,', 'The Alchemist', 'Quantity 2', '₹1,000']) {
      expect(html).toContain(part);
    }
    expect(html).toMatch(/href="[^"]+\/cart"/);
    expect(html).toContain(`href="${unsubscribe}"`);
    expect(text).toContain(unsubscribe);
  });

  it('shows names and titles as text, never as markup', () => {
    const bad = '<img src=x>';
    const { html } = cartReminderEmail(
      bad,
      [{ ...item, title: bad }],
      'The Lantern Library',
      unsubscribe
    );
    expect(html).not.toContain(bad);
  });
});
