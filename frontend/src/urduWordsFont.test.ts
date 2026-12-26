import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import en from '@/locales/en.json';

// English pages draw a few fixed Urdu words from a cut of Gulzar holding only
// their letters (fonts.css, 'Gulzar Words'). A changed word with a letter the
// cut lacks would be drawn half in another font, so it must be cut again.

const read = (file: string) => readFileSync(path.join(__dirname, file), 'utf8');

const coveredLetters = (): Set<number> => {
  const css = read('styles/fonts.css');
  const face = css.slice(css.indexOf("font-family: 'Gulzar Words'"));
  const range = face.slice(
    face.indexOf('unicode-range:'),
    face.indexOf(';', face.indexOf('unicode-range:'))
  );
  const letters = new Set<number>();
  for (const [, from, to] of range.matchAll(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/g)) {
    for (let code = parseInt(from, 16); code <= parseInt(to ?? from, 16); code += 1)
      letters.add(code);
  }
  return letters;
};

describe('the Urdu words font for English pages', () => {
  const covered = coveredLetters();
  const words = {
    'footer motto': read('app/components/Footer.tsx').match(/urdu-words[^>]*>\s*([^<\s]+)/)?.[1],
    'language switch': read('app/components/Shell.tsx').match(/"urdu-words">([^<]+)</)?.[1],
    'Chai Khana heading': en['chaiKhana.altName'],
  };

  it.each(Object.entries(words))('holds every letter of the %s', (_where, word) => {
    expect(word).toBeTruthy();
    const missing = [...word!.replace(/\s/g, '')].filter((ch) => !covered.has(ch.codePointAt(0)!));
    expect(missing).toEqual([]);
  });

  it('is served from the fonts folder', () => {
    expect(() => read('../public/fonts/gulzar-words-v1.woff2')).not.toThrow();
  });
});
