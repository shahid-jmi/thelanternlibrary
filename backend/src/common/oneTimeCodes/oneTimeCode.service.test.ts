import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startTestDatabase, stopTestDatabase } from '../../test/db.js';
import OneTimeCode from './oneTimeCode.model.js';
import {
  checkCode,
  issueCode,
  MAX_ATTEMPTS,
  MAX_SENDS_PER_HOUR,
  MAX_TOTAL_ATTEMPTS,
} from './oneTimeCode.service.js';

const purpose = 'verify-email' as const;
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 25, 10, 0) + minutes * 60_000);
const issue = (minutes: number, destination = 'mehak@test.com') =>
  issueCode({ purpose, channel: 'email', destination, now: at(minutes) });
const check = (code: string, minutes: number, destination = 'mehak@test.com') =>
  checkCode({ purpose, destination, code, now: at(minutes) });

beforeAll(startTestDatabase);
afterAll(stopTestDatabase);
beforeEach(async () => {
  await OneTimeCode.deleteMany({});
});

describe('one-time codes', () => {
  it('makes six digits, kept only as a hash, that work once', async () => {
    const issued = await issue(0);
    if (!('code' in issued)) throw new Error('expected a code');
    expect(issued.code).toMatch(/^\d{6}$/);
    const stored = await OneTimeCode.findOne().lean();
    expect(stored?.codeHash).not.toContain(issued.code);

    expect(await check(issued.code, 1)).toBe('ok');
    expect(await check(issued.code, 1)).toBe('expired');
  });

  it('expires after ten minutes', async () => {
    const issued = await issue(0);
    if (!('code' in issued)) throw new Error('expected a code');
    expect(await check(issued.code, 10)).toBe('expired');
  });

  it('matches the address whatever its case', async () => {
    const issued = await issue(0, 'Mehak@Test.com');
    if (!('code' in issued)) throw new Error('expected a code');
    expect(await check(issued.code, 1, ' mehak@test.com ')).toBe('ok');
  });

  it('sends at most one a minute, keeping the earlier code', async () => {
    const first = await issue(0);
    expect(await issue(0.5)).toEqual({ retryAfterSeconds: 30 });
    const second = await issue(1);
    if (!('code' in first) || !('code' in second)) throw new Error('expected codes');
    // Only the newest one works.
    expect(await check(first.code, 2)).not.toBe('ok');
    expect(await check(second.code, 2)).toBe('ok');
  });

  it(`sends at most ${MAX_SENDS_PER_HOUR} an hour`, async () => {
    for (let i = 0; i < MAX_SENDS_PER_HOUR; i++) {
      expect('code' in (await issue(i * 2))).toBe(true);
    }
    expect(await issue(10)).toEqual({ retryAfterSeconds: 50 * 60 });
    expect('code' in (await issue(60))).toBe(true);
  });

  it('keeps addresses and their codes apart', async () => {
    const mine = await issue(0, 'mehak@test.com');
    await issue(0, 'zoya@test.com');
    if (!('code' in mine)) throw new Error('expected a code');
    expect(await check(mine.code, 1, 'zoya@test.com')).not.toBe('ok');
    expect(await check(mine.code, 1, 'mehak@test.com')).toBe('ok');
  });

  it('counts wrong guesses per connection, so a stranger cannot use up your code', async () => {
    const issued = await issue(0);
    if (!('code' in issued)) throw new Error('expected a code');
    const guess = (code: string, client: string) =>
      checkCode({ purpose, destination: 'mehak@test.com', code, client, now: at(1) });

    for (let attempt = 1; attempt < MAX_ATTEMPTS; attempt += 1) {
      expect(await guess('000000', '203.0.113.9')).toBe('wrong');
    }
    expect(await guess('000000', '203.0.113.9')).toBe('too_many');
    expect(await guess(issued.code, '203.0.113.9')).toBe('too_many');

    // The owner, on another connection, still gets in.
    expect(await guess(issued.code, '198.51.100.7')).toBe('ok');
  });

  it(`stops all guessing after ${MAX_TOTAL_ATTEMPTS} wrong guesses in total`, async () => {
    const issued = await issue(0);
    if (!('code' in issued)) throw new Error('expected a code');
    for (let client = 0; client < MAX_TOTAL_ATTEMPTS; client += 1) {
      await checkCode({
        purpose,
        destination: 'mehak@test.com',
        code: '000000',
        client: `10.0.0.${client}`,
        now: at(1),
      });
    }
    expect(
      await checkCode({
        purpose,
        destination: 'mehak@test.com',
        code: issued.code,
        client: '198.51.100.7',
        now: at(1),
      })
    ).toBe('too_many');
  });
});
