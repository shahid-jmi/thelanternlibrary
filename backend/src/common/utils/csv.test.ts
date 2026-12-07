import { describe, expect, it } from 'vitest';
import { parseCsv, toCsv } from './csv.js';

describe('csv', () => {
  it('quotes everything and defuses formulas', () => {
    expect(toCsv([['a', 'say "hi"', '=SUM(A1)', 5, null]])).toBe(
      `"a","say ""hi""","'=SUM(A1)","5",""\r\n`
    );
  });

  it('parses quotes, commas and newlines inside fields, and skips blank lines', () => {
    const rows = parseCsv('﻿title,description\r\n"Rumi, Selected","Line one\nline ""two"""\n\n,\n');
    expect(rows).toEqual([
      ['title', 'description'],
      ['Rumi, Selected', 'Line one\nline "two"'],
    ]);
  });

  it('round-trips', () => {
    const rows = [['کیمیا گر', '₹400', 'a,b']];
    expect(parseCsv(toCsv(rows, { bom: true }))).toEqual(rows);
  });
});
