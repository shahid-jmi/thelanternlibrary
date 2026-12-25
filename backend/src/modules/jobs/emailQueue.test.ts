import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../common/services/mail.service.js', () => ({
  sendMail: vi.fn(async () => undefined),
  deliverMail: vi.fn(async () => undefined),
  sendPasswordResetEmail: vi.fn(async () => undefined),
}));

import env from '../../config/env.js';
import { deliverMail } from '../../common/services/mail.service.js';
import { runJob } from '../../jobs.js';
import { queueEmail, setJobInvokerForTests } from './jobs.dispatch.js';
import type { JobEvent } from './jobs.types.js';

const message = {
  to: 'reader@test.com',
  subject: 'Your order LL-1001 has shipped',
  text: 'On its way.',
  html: '<p>On its way.</p>',
};

const setJobsFunction = (name: string | null) => {
  (env as { jobsFunctionName: string | null }).jobsFunctionName = name;
};

describe('queueEmail', () => {
  let invoked: JobEvent[];

  beforeEach(() => {
    invoked = [];
    setJobInvokerForTests(async (event) => {
      invoked.push(event);
    });
  });

  afterEach(() => {
    setJobsFunction(null);
    setJobInvokerForTests(null);
  });

  it('leaves the email to the caller when there is no jobs function', async () => {
    expect(await queueEmail(message)).toBe(false);
    expect(invoked).toEqual([]);
  });

  it('hands the email to the jobs function on Lambda', async () => {
    setJobsFunction('lantern-jobs-test');
    expect(await queueEmail(message)).toBe(true);
    expect(invoked).toEqual([{ job: 'send-email', message }]);
  });

  it('falls back to the caller when the hand-off fails', async () => {
    setJobsFunction('lantern-jobs-test');
    setJobInvokerForTests(async () => {
      throw new Error('Lambda unavailable');
    });
    expect(await queueEmail(message)).toBe(false);
  });

  it('keeps an email too big for an async invoke with the caller', async () => {
    setJobsFunction('lantern-jobs-test');
    expect(await queueEmail({ ...message, html: 'x'.repeat(300_000) })).toBe(false);
    expect(invoked).toEqual([]);
  });
});

describe('send-email job', () => {
  afterEach(() => {
    vi.mocked(deliverMail).mockReset();
  });

  it('sends the queued email over SMTP', async () => {
    expect(await runJob({ job: 'send-email', message })).toBe(1);
    expect(deliverMail).toHaveBeenCalledWith(message);
  });

  it('fails the invocation when SMTP fails, without retrying', async () => {
    vi.mocked(deliverMail).mockRejectedValueOnce(new Error('SMTP down'));
    await expect(runJob({ job: 'send-email', message })).rejects.toThrow('SMTP down');
    expect(deliverMail).toHaveBeenCalledTimes(1);
  });
});
