import { describe, expect, it } from 'vitest';
import { slugify } from './slug.js';

describe('slugify', () => {
  it('makes readable URL slugs', () => {
    expect(slugify('The Alchemist (Urdu Edition)!')).toBe('the-alchemist-urdu-edition');
    expect(slugify('  Café & Chinar  ')).toBe('cafe-and-chinar');
    expect(slugify('کیمیا گر')).toBe('');
  });

  it('caps the length without a trailing dash', () => {
    const slug = slugify(`${'word '.repeat(40)}`);
    expect(slug.length).toBeLessThanOrEqual(80);
    expect(slug.endsWith('-')).toBe(false);
  });
});
