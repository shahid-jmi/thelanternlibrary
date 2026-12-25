import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import en from '@/locales/en.json';
import ur from '@/locales/ur.json';
import enAdmin from '@/locales/en.admin.json';
import urAdmin from '@/locales/ur.admin.json';

// The admin strings live in en.admin.json / ur.admin.json, fetched only with
// the admin pages (see i18n.ts). Any admin.* key the shop itself uses has to
// stay in the main files, or shoppers would see the raw key.

const APP_DIR = path.join(__dirname, 'app');

/** Code that only ever runs once the admin strings are in. */
const isAdminOnly = (file: string) =>
  /[\\/]components[\\/]admin[\\/]|[\\/]pages[\\/]Admin/.test(file) || /\.test\.tsx?$/.test(file);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return name === 'node_modules' ? [] : sourceFiles(full);
    return /\.tsx?$/.test(name) ? [full] : [];
  });
}

describe('admin strings split', () => {
  it('keeps every admin.* key the shop uses in the main locale files', () => {
    const missing: string[] = [];
    for (const file of sourceFiles(APP_DIR)) {
      if (isAdminOnly(file)) continue;
      const source = readFileSync(file, 'utf8');
      for (const [, key] of source.matchAll(/['"`](admin\.[A-Za-z0-9_.]+)['"`]/g)) {
        if (!(key in en) || !(key in ur)) missing.push(`${path.relative(APP_DIR, file)}: ${key}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('has the same keys in English and Urdu', () => {
    expect(Object.keys(ur).sort()).toEqual(Object.keys(en).sort());
    expect(Object.keys(urAdmin).sort()).toEqual(Object.keys(enAdmin).sort());
  });

  it('puts no key in both files', () => {
    expect(Object.keys(enAdmin).filter((key) => key in en)).toEqual([]);
  });
});
