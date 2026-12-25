import { describe, expect, it } from 'vitest';
import {
  accountDeletedEmail,
  customerPasswordResetEmail,
  verificationEmail,
} from './customer.emails.js';
import { adminPasswordResetEmail } from '../../common/services/mail.service.js';

const url = 'https://shop.test/account/verify-email?token=abc123';

describe('account emails', () => {
  it.each([
    ['verification', verificationEmail, 'Confirm my email', '48 hours'],
    ['customer reset', customerPasswordResetEmail, 'Choose a new password', '30 minutes'],
    ['admin reset', adminPasswordResetEmail, 'Choose a new password', '30 minutes'],
  ])('%s: branded, with a button and the link written out', (_name, build, button, expiry) => {
    const { html, text } = build(url);
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('/email/logo.png');
    expect(html).toContain('/email/lanterns.png');
    expect(html).toContain(`>${button}</a>`);
    // Once as the button, once written out for apps that hide buttons.
    expect(html.split(`href="${url}"`)).toHaveLength(3);
    expect(html).toContain(expiry);
    expect(text).toContain(url);
    expect(text).toContain(expiry);
  });

  it('account deleted: branded, and the name is text, never markup', () => {
    const { html, text } = accountDeletedEmail('<img src=x>');
    expect(html).toContain('/email/logo.png');
    expect(html).toContain('/email/lanterns.png');
    expect(html).toContain('Account deleted');
    expect(html).not.toContain('<img src=x>');
    expect(text).toContain('Hello <img src=x>,');
    expect(text).toContain('tax and accounting law');
  });
});
