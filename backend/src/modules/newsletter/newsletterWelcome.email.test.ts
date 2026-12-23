import { describe, expect, it } from 'vitest';
import { newsletterWelcomeEmail } from './newsletterWelcome.email.js';

const link = 'https://shop.test/newsletter/unsubscribe?token=abc-123';

describe('newsletterWelcomeEmail', () => {
  it('welcomes the reader and always carries their unsubscribe link', () => {
    const { html, text, subject } = newsletterWelcomeEmail('Mehak', 'The Lantern Library', link);
    expect(subject).toBe("You're on the Lantern Library list");
    expect(html).toContain('Hi Mehak,');
    expect(html).toContain(`href="${link}"`);
    expect(text).toContain(`Unsubscribe here: ${link}`);
  });

  it('copes without a name, and shows one as text', () => {
    expect(newsletterWelcomeEmail('', 'The Lantern Library', link).html).toContain('Hello,');
    const bad = '<img src=x>';
    expect(newsletterWelcomeEmail(bad, 'The Lantern Library', link).html).not.toContain(bad);
  });
});
