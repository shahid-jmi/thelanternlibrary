import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { Writable } from 'node:stream';
import express from 'express';
import pino from 'pino';
import serverless from 'serverless-http';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createHttpLogger, redactUrl } from '../common/middleware/httpLogger.js';

interface LogLine {
  level: number;
  msg: string;
  req?: { url?: string; query?: Record<string, string> };
  res?: { statusCode: number };
}

const captureLogs = () => {
  const lines: LogLine[] = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(JSON.parse(chunk.toString()) as LogLine);
      callback();
    },
  });
  return { lines, logger: pino({ level: 'info' }, stream) };
};

const buildApp = (logger: pino.Logger) => {
  const app = express();
  app.use(createHttpLogger(logger));
  app.use(express.json());
  app.get('/ok', (_req, res) => {
    res.json({ ok: true });
  });
  app.get('/renew', (_req, res) => {
    res.setHeader('X-Session-Token', 'eyJ.renewed-session-token');
    res.json({ ok: true });
  });
  app.post('/echo', (req, res) => {
    res.json({ got: req.body });
  });
  app.get('/slow', (_req, res) => {
    setTimeout(() => {
      if (!res.writableEnded) res.json({ late: true });
    }, 300);
  });
  return app;
};

const lambdaEvent = (method: string, path: string, body?: string) => ({
  version: '2.0',
  routeKey: '$default',
  rawPath: path,
  rawQueryString: '',
  headers: { host: 'api.test', ...(body ? { 'content-type': 'application/json' } : {}) },
  requestContext: { http: { method, path, sourceIp: '198.51.100.7' }, requestId: 'r1' },
  body,
  isBase64Encoded: false,
});

const waitFor = async (check: () => boolean) => {
  for (let i = 0; i < 50 && !check(); i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
};

describe('request logging', () => {
  it('logs Lambda (serverless-http) requests as completed, not aborted', async () => {
    const { lines, logger } = captureLogs();
    const handler = serverless(buildApp(logger));

    const get = (await handler(lambdaEvent('GET', '/ok'), {})) as { statusCode: number };
    const post = (await handler(lambdaEvent('POST', '/echo', '{"a":1}'), {})) as {
      statusCode: number;
    };
    await waitFor(() => lines.length >= 2);

    expect(get.statusCode).toBe(200);
    expect(post.statusCode).toBe(200);
    expect(lines.map((line) => [line.msg, line.level, line.res?.statusCode])).toEqual([
      ['request completed', 30, 200],
      ['request completed', 30, 200],
    ]);
  });

  it('still logs a normal HTTP request as completed', async () => {
    const { lines, logger } = captureLogs();
    await request(buildApp(logger)).get('/ok').expect(200);
    await waitFor(() => lines.length >= 1);

    expect(lines[0]?.msg).toBe('request completed');
  });

  it('still logs a client that hangs up early as aborted', async () => {
    const { lines, logger } = captureLogs();
    const server = http.createServer(buildApp(logger));
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const { port } = server.address() as AddressInfo;

    try {
      await new Promise<void>((resolve) => {
        const req = http.get({ port, path: '/slow' });
        req.on('error', () => resolve());
        setTimeout(() => {
          req.destroy();
          resolve();
        }, 50);
      });
      await waitFor(() => lines.length >= 1);

      expect(lines[0]?.msg).toBe('request aborted');
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});

describe('secret query values', () => {
  it('keeps a guest order token out of the request log', async () => {
    const { lines, logger } = captureLogs();
    const token = 'p4ZtqW9m-secret-order-link-token';
    await request(buildApp(logger)).get(`/ok?token=${token}&view=summary`);
    const text = JSON.stringify(lines);
    expect(text).not.toContain(token);
    const entry = lines.find((line) => line.req?.url);
    expect(entry?.req?.url).toBe('/ok?token=%5BREDACTED%5D&view=summary');
  });

  it('leaves other URLs alone', () => {
    expect(redactUrl('/api/v1/books?page=2')).toBe('/api/v1/books?page=2');
    expect(redactUrl('/api/v1/books')).toBe('/api/v1/books');
  });
});

describe('session tokens', () => {
  it('keeps a renewed customer session token out of the request log', async () => {
    const { lines, logger } = captureLogs();
    await request(buildApp(logger)).get('/renew').set('Authorization', 'Bearer eyJ.old-token');
    const text = JSON.stringify(lines);
    expect(text).not.toContain('renewed-session-token');
    expect(text).not.toContain('old-token');
  });
});
