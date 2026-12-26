import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// The check behind "deploy a chosen commit" (ROLLBACK.md), run against a
// small throwaway git repository.
const script = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../scripts/check-deploy-commit.sh'
);
let repo = '';
const git = (...args: string[]) =>
  execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
const commit = (message: string) => {
  writeFileSync(path.join(repo, 'file.txt'), `${message}\n`);
  git('add', '.');
  git('commit', '-q', '-m', message);
  return git('rev-parse', 'HEAD');
};
const check = (sha: string, branch = 'main', floor?: string) =>
  spawnSync('bash', [script, sha, branch], {
    cwd: repo,
    encoding: 'utf8',
    env: { ...process.env, ...(floor ? { ROLLBACK_FLOOR: floor } : {}) },
  });

let beforeFloor = '';
let floor = '';
let afterFloor = '';
let elsewhere = '';

beforeAll(() => {
  repo = mkdtempSync(path.join(tmpdir(), 'deploy-check-'));
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  beforeFloor = commit('bcrypt only');
  floor = commit('argon2id');
  afterFloor = commit('later fix');
  git('checkout', '-q', '-b', 'other');
  elsewhere = commit('not on main');
  git('checkout', '-q', 'main');
});

afterAll(() => {
  rmSync(repo, { recursive: true, force: true });
});

describe('check-deploy-commit.sh', () => {
  it('accepts the floor itself and anything after it on the branch', () => {
    for (const sha of [floor, afterFloor, afterFloor.slice(0, 7)]) {
      const result = check(sha, 'main', floor);
      expect(result.status).toBe(0);
      expect(result.stdout.trim()).toMatch(/^[0-9a-f]{40}$/);
    }
  });

  it('refuses a commit older than the floor (Argon2id)', () => {
    const result = check(beforeFloor, 'main', floor);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('older than');
    expect(result.stderr).toContain('ROLLBACK.md');
  });

  it("refuses a commit that isn't in the branch's history, or isn't a commit", () => {
    expect(check(elsewhere, 'main', floor).stderr).toContain('not in the history of main');
    expect(check('not-a-sha', 'main', floor).stderr).toContain('is not a commit id');
    expect(check('abcdef1234', 'main', floor).stderr).toContain('not in this repository');
  });

  it('refuses everything while the floor commit is missing', () => {
    expect(check(afterFloor, 'main', 'deadbee').stderr).toContain('rollback floor deadbee');
  });

  it('uses 4161ebc as the floor by default', () => {
    expect(
      spawnSync('grep', ['-q', 'ROLLBACK_FLOOR="${ROLLBACK_FLOOR:-4161ebc}"', script]).status
    ).toBe(0);
  });
});

describe('the deploy workflow', () => {
  it("checks every run's commit, then tests and deploys exactly that commit", async () => {
    const { readFileSync } = await import('node:fs');
    const workflow = readFileSync(
      path.resolve(path.dirname(script), '../../.github/workflows/backend-deploy.yml'),
      'utf8'
    );
    expect(workflow).toContain('commit:');
    expect(workflow).toContain('scripts/check-deploy-commit.sh "$CHOSEN" "$GITHUB_REF_NAME"');
    // The tests and the deploy both check out the chosen commit.
    expect(workflow.match(/ref: \$\{\{ needs\.resolve\.outputs\.sha \}\}/g)).toHaveLength(2);
    expect(workflow).toContain('needs: [resolve, test]');
  });
});
