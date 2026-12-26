import argon2 from 'argon2';
import { describe, expect, it } from 'vitest';
import { hashPassword, needsRehash, verifyPassword } from './passwordHash.js';

// bcryptjs, cost 10, of 'legacy-pass-1': what accounts made before Argon2 hold.
const LEGACY_BCRYPT = '$2a$10$kvufQLS88lYKRSZQqd.Q3O76SxKVLpuHFrDQefz3/UYWAe46Uis8K';

describe('hashPassword', () => {
  it('makes an Argon2id hash with 19 MiB, 2 passes, 1 lane', async () => {
    const hash = await hashPassword('reader-pass-1');
    expect(hash.startsWith('$argon2id$v=19$m=19456,t=2,p=1$')).toBe(true);
  });

  it('salts each hash', async () => {
    expect(await hashPassword('same')).not.toBe(await hashPassword('same'));
  });
});

describe('verifyPassword', () => {
  it('checks Argon2id hashes', async () => {
    const hash = await hashPassword('reader-pass-1');
    expect(await verifyPassword('reader-pass-1', hash)).toBe(true);
    expect(await verifyPassword('reader-pass-2', hash)).toBe(false);
  });

  it('checks bcrypt hashes from before the switch', async () => {
    expect(await verifyPassword('legacy-pass-1', LEGACY_BCRYPT)).toBe(true);
    expect(await verifyPassword('legacy-pass-2', LEGACY_BCRYPT)).toBe(false);
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['empty', ''],
    ['plain text', 'reader-pass-1'],
    ['a broken Argon2id hash', '$argon2id$v=19$m=19456,t=2,p=1$not-base64!'],
    ['a truncated bcrypt hash', LEGACY_BCRYPT.slice(0, 40)],
    ['another algorithm', '$argon2i$v=19$m=19456,t=2,p=1$c29tZXNhbHQ$aGFzaA'],
  ])('returns false for %s', async (_label, stored) => {
    expect(await verifyPassword('reader-pass-1', stored)).toBe(false);
  });
});

describe('needsRehash', () => {
  it('is true for bcrypt', () => {
    expect(needsRehash(LEGACY_BCRYPT)).toBe(true);
  });

  it('is false for a hash made with the current settings', async () => {
    expect(needsRehash(await hashPassword('reader-pass-1'))).toBe(false);
  });

  it('is true for Argon2id made with other settings', async () => {
    const weaker = await argon2.hash('reader-pass-1', {
      type: argon2.argon2id,
      memoryCost: 8192,
      timeCost: 1,
      parallelism: 1,
    });
    expect(needsRehash(weaker)).toBe(true);
  });
});
