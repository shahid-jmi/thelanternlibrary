import { describe, expect, it } from 'vitest';
import { giftCardEmail, giftCardReceiptEmail } from './giftCard.email.js';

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
    // Gift cards wear the ribbon, not the order emails' chinar leaves.
    expect(email.html).toContain('/email/ribbon.png');
    expect(email.html).not.toContain('/email/chinar.png');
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

describe('giftCardReceiptEmail', () => {
  const purchase = { buyerName: 'Bilal', amount: 1000, reference: 'GC-0007' };

  it('is branded with the ribbon, and shows what was paid and where the card went', () => {
    const email = giftCardReceiptEmail(
      purchase,
      { to: 'recipient', name: 'Aisha', email: 'aisha@test.com' },
      'The Lantern Library'
    );
    expect(email.subject).toBe('Your The Lantern Library gift card receipt (GC-0007)');
    expect(email.html).toContain('/email/ribbon.png');
    for (const body of [email.text, email.html]) {
      expect(body).toContain('Hi Bilal,');
      expect(body).toContain('₹1,000');
      expect(body).toContain('GC-0007');
      expect(body).toContain('to Aisha at aisha@test.com');
    }
  });

  it('says when the card went to the buyer, or is still on its way', () => {
    const toBuyer = giftCardReceiptEmail(purchase, { to: 'buyer' }, 'The Lantern Library');
    expect(toBuyer.text).toContain('emailed the gift card to you separately');
    const pending = giftCardReceiptEmail(purchase, { to: 'pending' }, 'The Lantern Library');
    expect(pending.text).toContain('will email it shortly');
  });

  it("shows the buyer's name as text, never as markup", () => {
    const { html } = giftCardReceiptEmail(
      { ...purchase, buyerName: '<img src=x>' },
      { to: 'buyer' },
      'The Lantern Library'
    );
    expect(html).not.toContain('<img src=x>');
  });
});
