import { afterEach, describe, expect, it, vi } from 'vitest';
import env from '../../config/env.js';
import logger from '../utils/logger.js';
import { logUnsentSecret } from './mail.service.js';

// Without SMTP, reset links and codes reach the log only on a developer's own
// machine; a deployed server says it couldn't send, never what.
const original = { nodeEnv: env.nodeEnv, isLambda: env.isLambda };
afterEach(() => {
  Object.assign(env, original);
  vi.restoreAllMocks();
});

const logged = () => {
  const warn = vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
  const error = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
  return () => JSON.stringify([...warn.mock.calls, ...error.mock.calls]);
};

describe('logUnsentSecret', () => {
  it.each([
    ['production', false],
    ['development', true],
  ] as const)('never logs the secret when NODE_ENV=%s, Lambda=%s', async (nodeEnv, isLambda) => {
    Object.assign(env, { nodeEnv, isLambda });
    const calls = logged();
    logUnsentSecret('sign-in code', { to: 'a@test.com', secret: '482913', kind: 'code' });
    expect(calls()).not.toContain('482913');
    expect(calls()).toContain('sign-in code was not sent');
  });

  it('logs it on a local development machine, to test by hand', () => {
    Object.assign(env, { nodeEnv: 'development', isLambda: false });
    const calls = logged();
    logUnsentSecret('reset link', {
      to: 'a@test.com',
      secret: 'http://localhost:5173/reset?token=abc',
      kind: 'link',
    });
    expect(calls()).toContain('token=abc');
  });
});
