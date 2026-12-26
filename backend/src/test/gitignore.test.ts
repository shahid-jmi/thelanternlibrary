import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// Secrets files must never be committable; only the examples are tracked.
const repo = path.resolve(__dirname, '../../..');
const ignored = (file: string) =>
  spawnSync('git', ['check-ignore', '-q', file], { cwd: repo }).status === 0;

describe('.gitignore', () => {
  it.each([
    '.env',
    '.env.production',
    '.env.development',
    'backend/.env',
    'backend/.env.production',
    'frontend/.env.local',
    'frontend/.env.development',
    'frontend/.env.production',
    'backend/.lambda-params.prod.yaml',
  ])('ignores %s', (file) => expect(ignored(file)).toBe(true));

  it.each(['backend/.env.example', 'frontend/.env.example'])('keeps %s', (file) =>
    expect(ignored(file)).toBe(false)
  );
});
