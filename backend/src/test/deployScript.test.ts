import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// Runs a copy of scripts/deploy-lambda.sh in an empty folder, with a fake
// `sam` that only records it was reached, so nothing can deploy.
const script = path.resolve(__dirname, '../../scripts/deploy-lambda.sh');

const sandbox = (files: Record<string, string>) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'deploy-guard-'));
  mkdirSync(path.join(dir, 'scripts'));
  mkdirSync(path.join(dir, 'bin'));
  copyFileSync(script, path.join(dir, 'scripts/deploy-lambda.sh'));
  writeFileSync(path.join(dir, 'bin/sam'), '#!/bin/sh\necho "SAM REACHED" >&2\nexit 99\n');
  chmodSync(path.join(dir, 'bin/sam'), 0o755);
  writeFileSync(path.join(dir, '.gitignore'), '.lambda-params.*.yaml\n');
  for (const [name, body] of Object.entries(files)) writeFileSync(path.join(dir, name), body);
  execFileSync('git', ['init', '-q'], { cwd: dir });
  return dir;
};

const run = (dir: string, env: Record<string, string>) =>
  spawnSync('bash', ['scripts/deploy-lambda.sh', 'prod', '--confirm-prod'], {
    cwd: dir,
    env: { PATH: `${path.join(dir, 'bin')}:${process.env.PATH}`, HOME: dir, ...env },
    encoding: 'utf8',
  });

describe('deploy-lambda.sh prod guard', () => {
  it('refuses a prod deploy from a laptop', () => {
    const dir = sandbox({ '.lambda-params.prod.yaml': 'MongoUri: prod\n' });
    const result = run(dir, {});
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('GitHub Actions only');
    expect(result.stderr).not.toContain('SAM REACHED');
  });

  it("refuses prod settings that are a copy of dev's", () => {
    const same = 'MongoUri: mongodb+srv://shared\nJwtSecret: shared-secret\n';
    const dir = sandbox({ '.lambda-params.prod.yaml': same, '.lambda-params.dev.yaml': same });
    const result = run(dir, { CI: 'true' });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('same MongoUri as dev');
    expect(result.stderr).not.toContain('mongodb+srv://shared');
    expect(result.stderr).not.toContain('SAM REACHED');
  });

  it('lets CI through to SAM with real prod settings', () => {
    const dir = sandbox({
      '.lambda-params.prod.yaml': 'MongoUri: prod-db\nJwtSecret: prod-key\n',
      '.lambda-params.dev.yaml': 'MongoUri: dev-db\nJwtSecret: dev-key\n',
    });
    const result = run(dir, { CI: 'true' });
    expect(result.stderr).toContain('SAM REACHED');
  });
});
