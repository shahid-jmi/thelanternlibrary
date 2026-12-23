import { describe, expect, it } from 'vitest';
import { giftCardEmail } from './giftCard.email.js';

const card = {
  code: 'GIFT-7KQ4-M9XR',
  initialValue: 1000,
  recipientName: 'Aisha',
  senderName: 'Bilal',
  message: 'Happy birthday!\nPick something good.',
  expiresAt: new Date('2027-12-23T06:00:00Z'),
};

describe('giftCardEmail', () => {
  it('has everything needed to use the card, with or without HTML', () => {
    const email = giftCardEmail(card, 'The Lantern Library');
    expect(email.subject).toBe('A ₹1,000 gift card for you from Bilal');
    for (const body of [email.text, email.html]) {
      expect(body).toContain('₹1,000');
      expect(body).toContain('GIFT-7KQ4-M9XR');
      expect(body).toContain('23 December 2027');
      expect(body).toContain('Aisha');
      expect(body).toContain('Bilal');
      expect(body).toContain('Happy birthday!');
    }
    expect(email.html).toContain('Happy birthday!<br>Pick something good.');
  });

  it("shows the buyer's text as text, never as markup", () => {
    const bad = '<img src=x onerror="alert(1)">';
    const { html } = giftCardEmail(
      { ...card, recipientName: bad, senderName: bad, message: bad },
      'The Lantern Library'
    );
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x');
  });

  it('leaves out what the buyer left blank', () => {
    const { html, text, subject } = giftCardEmail(
      { ...card, recipientName: '', senderName: '', message: '' },
      'The Lantern Library'
    );
    expect(subject).toBe('A ₹1,000 gift card for you');
    expect(text).toContain('Hello,');
    expect(text).not.toContain('“');
    expect(html).toContain('For you');
    expect(html).not.toContain('— ');
  });
});
