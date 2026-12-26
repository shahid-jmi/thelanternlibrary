import { describe, expect, it } from 'vitest';
import { httpUrlOrNull, isHttpUrl } from './httpUrl.js';

describe('isHttpUrl', () => {
  it.each(['https://track.example.com/EK1', 'http://example.com', 'https://example.com/a?b=c#d'])(
    'accepts %s',
    (value) => expect(isHttpUrl(value)).toBe(true)
  );

  it.each([
    'javascript:alert(1)',
    'JAVASCRIPT:alert(1)',
    'java\tscript:alert(1)',
    'data:text/html,hi',
    'vbscript:x',
    'mailto:a@b.c',
    'ftp://example.com',
    '//example.com',
    '/relative',
    'example.com',
    ' https://example.com',
    '',
    null,
    42,
  ])('refuses %j', (value) => expect(isHttpUrl(value)).toBe(false));

  it('turns anything unsafe into null', () => {
    expect(httpUrlOrNull('javascript:alert(1)')).toBeNull();
    expect(httpUrlOrNull('https://a.example')).toBe('https://a.example');
  });
});
