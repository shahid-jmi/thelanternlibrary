import { readFileSync } from 'node:fs';
import { Writable } from 'node:stream';
import express from 'express';
import pino from 'pino';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import logger, { logMixin } from '../common/utils/logger.js';
import { runWithRequestId, requestIdMiddleware } from '../common/utils/requestContext.js';
import { runInBackground, drainBackgroundTasks } from '../common/utils/backgroundTasks.js';
import { createHttpLogger } from '../common/middleware/httpLogger.js';
import { deliverMail } from '../common/services/mail.service.js';
import env from '../config/env.js';

const captureLogs = () => {
  const lines: Array<Record<string, unknown>> = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(JSON.parse(chunk.toString()) as Record<string, unknown>);
      callback();
    },
  });
  return { lines, log: pino({ level: 'info', mixin: logMixin }, stream) };
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('request id on every log line', () => {
  it('stamps lines written inside a request, background work included', async () => {
    const { lines, log } = captureLogs();
    await runWithRequestId('lambda-req-1', async () => {
      log.info('in the handler');
      runInBackground(async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        log.info('in the background');
      }, 'test task');
      await drainBackgroundTasks();
    });
    log.info('outside any request');

    expect(lines.map((line) => [line.msg, line.requestId])).toEqual([
      ['in the handler', 'lambda-req-1'],
      ['in the background', 'lambda-req-1'],
      ['outside any request', undefined],
    ]);
  });

  it('gives each request an id, returns it as X-Request-Id and logs it', async () => {
    const { lines, log } = captureLogs();
    const app = express();
    app.use(requestIdMiddleware);
    app.use(createHttpLogger(log));
    app.get('/ok', (_req, res) => {
      log.info('handler line');
      res.json({ ok: true });
    });

    const response = await request(app).get('/ok');
    const id = response.headers['x-request-id'];
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    await new Promise((resolve) => setImmediate(resolve));
    const handlerLine = lines.find((line) => line.msg === 'handler line');
    const requestLine = lines.find((line) => line.msg === 'request completed');
    expect(handlerLine?.requestId).toBe(id);
    expect(requestLine?.requestId).toBe(id);
    expect((requestLine?.req as { id?: string }).id).toBe(id);
  });

  it('adds the Lambda request id to the API Gateway access log', () => {
    const template = readFileSync(new URL('../../template.yaml', import.meta.url), 'utf8');
    expect(template).toContain('"lambdaRequestId":"$context.integration.requestId"');
  });
});

describe('the SMTP warning', () => {
  it('names neither the address nor the subject', async () => {
    const saved = env.smtp;
    env.smtp = null;
    const warn = vi.spyOn(logger, 'warn');
    try {
      await deliverMail({
        to: 'reader@test.com',
        subject: 'Order for Mehak',
        text: 'x',
        html: '<p>x</p>',
      });
    } finally {
      env.smtp = saved;
    }
    expect(warn).toHaveBeenCalledWith('SMTP is not configured; skipping email');
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/reader@test|Mehak/);
  });
});
