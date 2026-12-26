import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import ContactText from './ContactText';

it('links every email and phone number and keeps the wording', () => {
  const text = 'Please email a@b.com, or call +91 99062 17160. Again: a@b.com.';
  const { container } = render(<ContactText text={text} email="a@b.com" phone="+91 99062 17160" />);
  expect(container).toHaveTextContent(text);
  expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
    'mailto:a@b.com',
    'tel:+919906217160',
    'mailto:a@b.com',
  ]);
});

it('leaves text alone when there is no phone number', () => {
  const { container } = render(<ContactText text="No contacts here." email="a@b.com" phone="" />);
  expect(container.innerHTML).toBe('No contacts here.');
});

it('never lets the email address be hyphenated', () => {
  render(<ContactText text="Write to shop@example.com today" email="shop@example.com" phone="" />);
  const link = screen.getByRole('link', { name: 'shop@example.com' });
  expect(link).toHaveAttribute('href', 'mailto:shop@example.com');
  expect(link.className).toContain('hyphens-none');
});
