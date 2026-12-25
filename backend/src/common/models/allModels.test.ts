import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// The jobs Lambda builds indexes only for the models allModels.ts loads.
const SRC = path.resolve(__dirname, '../..');

const modelFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return modelFiles(full);
    return name.endsWith('.model.ts') ? [full] : [];
  });

describe('allModels', () => {
  it('imports every *.model.ts file', () => {
    const source = readFileSync(path.join(__dirname, 'allModels.ts'), 'utf8');
    const imported = new Set(
      [...source.matchAll(/^import '([^']+)\.js';$/gm)].map(([, spec]) =>
        path.resolve(__dirname, `${spec}.ts`)
      )
    );
    const missing = modelFiles(SRC).filter((file) => !imported.has(file));
    expect(missing).toEqual([]);
  });
});
