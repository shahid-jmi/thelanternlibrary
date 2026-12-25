import { afterEach, describe, expect, it, vi } from 'vitest';

const { smtpSend } = vi.hoisted(() => ({ smtpSend: vi.fn(async () => ({})) }));

vi.mock('nodemailer', () => ({
  default: { createTransport: () => ({ sendMail: smtpSend }) },
}));

vi.mock('../../config/env.js', async (importOriginal) => {
  const original = (await importOriginal<{ default: object }>()).default;
  return {
    default: {
      ...original,
      smtp: { host: 'smtp.test', port: 587, user: 'u', password: 'p', from: 'shop@test.com' },
    },
  };
});

vi.mock('../../modules/jobs/jobs.dispatch.js', () => ({ queueEmail: vi.fn() }));

import { queueEmail } from '../../modules/jobs/jobs.dispatch.js';
import { sendMail } from './mail.service.js';

const message = { to: 'reader@test.com', subject: 'Hello', text: 'Hi', html: '<p>Hi</p>' };

describe('sendMail', () => {
  afterEach(() => {
    vi.mocked(queueEmail).mockReset();
    smtpSend.mockClear();
  });

  it('leaves the sending to the jobs function once the email is queued', async () => {
    vi.mocked(queueEmail).mockResolvedValue(true);
    await sendMail(message);
    expect(queueEmail).toHaveBeenCalledWith(message);
    expect(smtpSend).not.toHaveBeenCalled();
  });

  it('sends over SMTP itself when the email was not queued', async () => {
    vi.mocked(queueEmail).mockResolvedValue(false);
    await sendMail(message);
    expect(smtpSend).toHaveBeenCalledWith({ from: 'shop@test.com', ...message });
  });

  it('passes extra headers, such as List-Unsubscribe, on to SMTP', async () => {
    vi.mocked(queueEmail).mockResolvedValue(false);
    const headers = { 'List-Unsubscribe': '<https://shop.test/stop>' };
    await sendMail({ ...message, headers });
    expect(smtpSend).toHaveBeenCalledWith(expect.objectContaining({ headers }));
  });
});
