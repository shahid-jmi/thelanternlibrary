import { createServer, type Server } from 'node:http';
import { createServer as createTcpServer, type AddressInfo, type Socket } from 'node:net';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { S3Client, HeadObjectCommand } from '@aws-sdk/client-s3';
import env from '../config/env.js';
import { MONGO_TIMEOUTS, poolOptions } from '../config/db.js';
import { R2_CLIENT_LIMITS } from '../config/r2.js';
import { JOBS_CLIENT_LIMITS } from '../modules/jobs/jobs.dispatch.js';
import { SMTP_TIMEOUTS, deliverMail } from '../common/services/mail.service.js';
import {
  GOOGLE_CERTS_TIMEOUT_MS,
  verifyGoogleIdToken,
} from '../modules/customers/google.verifier.js';
import Book from '../modules/books/book.model.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// Every outside call a request makes has a limit that ends inside the API's
// 29 seconds (API Gateway stops at 30).
const API_LIMIT_MS = 29_000;

// A server that accepts connections and then never says a word.
const silentServers: Array<Server | ReturnType<typeof createTcpServer>> = [];
const sockets: Socket[] = [];
const silentHttp = async (): Promise<string> => {
  const server = createServer(() => undefined);
  server.on('connection', (socket) => sockets.push(socket));
  silentServers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
};
const silentTcp = async (): Promise<number> => {
  const server = createTcpServer((socket) => sockets.push(socket));
  silentServers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return (server.address() as AddressInfo).port;
};

beforeAll(async () => {
  await startTestDatabase();
});

afterAll(async () => {
  sockets.forEach((socket) => socket.destroy());
  await Promise.all(
    silentServers.map((server) => new Promise((resolve) => server.close(() => resolve(null))))
  );
  await stopTestDatabase();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('MongoDB', () => {
  it('limits every query on the server, and never sets the driver timeoutMS', () => {
    expect(mongoose.get('maxTimeMS')).toBe(MONGO_TIMEOUTS.queryMs);
    const options = poolOptions();
    expect(options).toMatchObject({
      serverSelectionTimeoutMS: 5_000,
      connectTimeoutMS: 5_000,
      socketTimeoutMS: 20_000,
    });
    expect(options).not.toHaveProperty('timeoutMS');
    expect(MONGO_TIMEOUTS.serverSelectionMs + MONGO_TIMEOUTS.queryMs).toBeLessThan(API_LIMIT_MS);
  });

  it('stops a slow query with the global limit', async () => {
    await Book.create({
      title: { en: 'Slow' },
      description: { en: 'x' },
      author: 'A',
      price: 1,
      genre: 'fiction',
      language: 'english',
    });
    mongoose.set('maxTimeMS', 100);
    try {
      const slow = Book.find({ $where: 'sleep(1000) || true' }).lean().exec();
      await expect(slow).rejects.toMatchObject({ codeName: 'MaxTimeMSExpired' });
    } finally {
      mongoose.set('maxTimeMS', MONGO_TIMEOUTS.queryMs);
    }
  });
});

describe('SMTP', () => {
  it('gives up on a mail server that never answers', async () => {
    expect(SMTP_TIMEOUTS).toEqual({
      connectionTimeout: 5_000,
      greetingTimeout: 5_000,
      socketTimeout: 10_000,
    });
    const port = await silentTcp();
    const saved = env.smtp;
    env.smtp = { host: '127.0.0.1', port, user: '', password: '', from: 'shop@test.com' };
    try {
      const started = Date.now();
      await expect(
        deliverMail({ to: 'a@test.com', subject: 's', text: 't', html: '<p>t</p>' })
      ).rejects.toThrow(/Greeting never received|timeout/i);
      const took = Date.now() - started;
      expect(took).toBeGreaterThanOrEqual(SMTP_TIMEOUTS.greetingTimeout - 100);
      expect(took).toBeLessThan(SMTP_TIMEOUTS.greetingTimeout + 3_000);
    } finally {
      env.smtp = saved;
    }
  }, 15_000);
});

describe('AWS clients (R2 and the jobs hand-off)', () => {
  it('end inside the API limit, even after a retry', () => {
    for (const limits of [R2_CLIENT_LIMITS, JOBS_CLIENT_LIMITS]) {
      const { connectionTimeout, requestTimeout, throwOnRequestTimeout } = limits.requestHandler;
      expect(throwOnRequestTimeout).toBe(true);
      expect(limits.maxAttempts * (connectionTimeout + requestTimeout)).toBeLessThan(
        API_LIMIT_MS - 3_000
      );
    }
  });

  it('turn a silent server into an error instead of waiting', async () => {
    const endpoint = await silentHttp();
    const client = new S3Client({
      region: 'auto',
      endpoint,
      forcePathStyle: true,
      credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
      ...R2_CLIENT_LIMITS,
      maxAttempts: 1,
      // Our settings, with a shorter wait so the test is quick.
      requestHandler: { ...R2_CLIENT_LIMITS.requestHandler, requestTimeout: 200 },
    });
    const started = Date.now();
    await expect(client.send(new HeadObjectCommand({ Bucket: 'b', Key: 'k' }))).rejects.toThrow(
      /timeout|exceeded/i
    );
    expect(Date.now() - started).toBeLessThan(3_000);
    client.destroy();
  });
});

describe('Google sign-in', () => {
  it('fails the sign-in when fetching Google keys takes too long', async () => {
    expect(GOOGLE_CERTS_TIMEOUT_MS).toBe(5_000);
    const saved = env.googleClientId;
    env.googleClientId = 'client.apps.googleusercontent.com';
    // Google never answers; the request ends only when its signal aborts.
    const fetchMock = vi.fn(
      (_input: unknown, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal!.reason));
        })
    );
    vi.stubGlobal('fetch', fetchMock);
    try {
      const started = Date.now();
      expect(await verifyGoogleIdToken('header.payload.signature')).toBeNull();
      const took = Date.now() - started;
      expect(fetchMock).toHaveBeenCalled();
      expect(took).toBeGreaterThanOrEqual(GOOGLE_CERTS_TIMEOUT_MS - 100);
      expect(took).toBeLessThan(GOOGLE_CERTS_TIMEOUT_MS + 3_000);
    } finally {
      env.googleClientId = saved;
    }
  }, 15_000);
});
