import { describe, expect, it } from 'vitest';
import { httpUrlOrNull, isHttpUrl } from '@/app/lib/safeUrl';

describe('isHttpUrl', () => {
  it.each(['https://track.example.com/EK1', 'http://example.com/a?b=1'])('accepts %s', (url) =>
    expect(isHttpUrl(url)).toBe(true)
  );

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,<b>x</b>',
    'vbscript:x',
    '//example.com',
    'example.com',
    ' https://example.com',
    '',
    null,
  ])('refuses %j', (url) => expect(isHttpUrl(url)).toBe(false));

  it('gives null for anything that must not become a link', () => {
    expect(httpUrlOrNull('javascript:alert(1)')).toBeNull();
    expect(httpUrlOrNull('https://a.example')).toBe('https://a.example');
  });
});
