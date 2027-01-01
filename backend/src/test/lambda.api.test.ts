import { createHmac, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { hashPassword } from '../common/utils/passwordHash.js';
import request from 'supertest';
import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
  Context,
} from 'aws-lambda';

// Runs src/lambda.ts as Lambda would: set before env.ts is first imported.
vi.hoisted(() => {
  process.env.AWS_LAMBDA_FUNCTION_NAME = 'lantern-api-test';
});

// Slow email, to prove the handler waits for it before returning.
const sentMail = vi.hoisted(() => [] as Array<{ to: string; subject: string }>);
vi.mock('../common/services/mail.service.js', () => ({
  sendMail: vi.fn(async (message: { to: string; subject: string }) => {
    await new Promise((resolve) => setTimeout(resolve, 200));
    sentMail.push(message);
  }),
  sendPasswordResetEmail: vi.fn(async () => undefined),
}));

// Capture the exact bytes multer handed to the image pipeline (sharp and R2
// are not what's under test here).
const uploadedBuffers = vi.hoisted(() => [] as Buffer[]);
vi.mock('../common/services/cover-image.service.js', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  uploadCoverImageAsset: vi.fn(async (buffer: Buffer) => {
    uploadedBuffers.push(Buffer.from(buffer));
    return { url: 'https://covers.test.example.com/gallery/x.webp', key: 'gallery/x.webp' };
  }),
}));

import { handler } from '../lambda.js';
import createApp from '../app.js';
import env from '../config/env.js';
import { listenForTests } from './server.js';
import { pendingBackgroundTaskCount } from '../common/utils/backgroundTasks.js';
import {
  MAX_UPLOAD_TOTAL_BYTES,
  UPLOAD_TOO_LARGE_MESSAGE,
} from '../common/middleware/uploadLimits.js';
import Admin from '../modules/admin-auth/admin.model.js';
import AdminActivity from '../modules/activity/activity.model.js';
import Book from '../modules/books/book.model.js';
import Order from '../modules/orders/order.model.js';
import Counter from '../common/models/counter.js';
import StoreSettings, { DEFAULT_SETTINGS } from '../modules/settings/settings.model.js';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from './db.js';

type Result = APIGatewayProxyStructuredResultV2 & { headers: Record<string, string> };

interface EventInput {
  method?: string;
  path: string;
  query?: string;
  headers?: Record<string, string>;
  body?: Buffer | string;
  // What API Gateway does with a body it treats as binary.
  base64?: boolean;
  sourceIp?: string;
}

// An HTTP API (payload format 2.0) event, shaped like API Gateway sends it.
const event = ({
  method = 'GET',
  path,
  query = '',
  headers = {},
  body,
  base64 = false,
  sourceIp = '198.51.100.7',
}: EventInput): APIGatewayProxyEventV2 => {
  const bytes = body === undefined ? undefined : Buffer.isBuffer(body) ? body : Buffer.from(body);
  return {
    version: '2.0',
    routeKey: '$default',
    rawPath: path,
    rawQueryString: query,
    headers: {
      host: 'abc123.execute-api.ap-south-1.amazonaws.com',
      // API Gateway appends the caller to whatever X-Forwarded-For it was sent.
      'x-forwarded-for': headers['x-forwarded-for']
        ? `${headers['x-forwarded-for']}, ${sourceIp}`
        : sourceIp,
      ...(bytes ? { 'content-length': String(bytes.length) } : {}),
      ...Object.fromEntries(Object.entries(headers).filter(([k]) => k !== 'x-forwarded-for')),
    },
    requestContext: {
      accountId: '123456789012',
      apiId: 'abc123',
      domainName: 'abc123.execute-api.ap-south-1.amazonaws.com',
      domainPrefix: 'abc123',
      http: { method, path, protocol: 'HTTP/1.1', sourceIp, userAgent: 'vitest' },
      requestId: `req-${Math.random()}`,
      routeKey: '$default',
      stage: '$default',
      time: new Date().toISOString(),
      timeEpoch: Date.now(),
    },
    body: bytes ? bytes.toString(base64 ? 'base64' : 'utf8') : undefined,
    isBase64Encoded: base64,
  };
};

const context = { awsRequestId: 'test', functionName: 'lantern-api-test' } as Context;

const invoke = async (input: EventInput): Promise<Result> =>
  (await handler(event(input), context)) as Result;

const bodyBytes = (result: Result): Buffer =>
  Buffer.from(result.body ?? '', result.isBase64Encoded ? 'base64' : 'utf8');

const json = (result: Result) => JSON.parse(bodyBytes(result).toString('utf8'));

const SUPER = { email: 'super@test.com', password: 'super-secret-1' };
let token = '';
const auth = () => ({ authorization: `Bearer ${token}` });

const login = (sourceIp: string, forwardedFor?: string) =>
  invoke({
    method: 'POST',
    path: '/api/v1/admin/auth/login',
    headers: {
      'content-type': 'application/json',
      ...(forwardedFor ? { 'x-forwarded-for': forwardedFor } : {}),
    },
    body: JSON.stringify({ email: 'nobody@test.com', password: 'wrong-password' }),
    sourceIp,
  });

const multipart = (fields: Record<string, string>, file?: { name: string; bytes: Buffer }) => {
  const boundary = `----lantern${randomBytes(8).toString('hex')}`;
  const parts: Buffer[] = [];
  for (const [name, value] of Object.entries(fields)) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`
      )
    );
  }
  if (file) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${file.name}"; filename="photo.png"\r\nContent-Type: image/png\r\n\r\n`
      ),
      file.bytes,
      Buffer.from('\r\n')
    );
  }
  parts.push(Buffer.from(`--${boundary}--\r\n`));
  return { body: Buffer.concat(parts), contentType: `multipart/form-data; boundary=${boundary}` };
};

beforeAll(async () => {
  await startTestDatabase();
});

afterAll(async () => {
  await stopTestDatabase();
  delete process.env.AWS_LAMBDA_FUNCTION_NAME;
});

beforeEach(async () => {
  await clearTestDatabase();
  sentMail.length = 0;
  uploadedBuffers.length = 0;
  await Admin.create({
    email: SUPER.email,
    passwordHash: await hashPassword(SUPER.password),
    role: 'super_admin',
    isActive: true,
  });
  const result = await invoke({
    method: 'POST',
    path: '/api/v1/admin/auth/login',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(SUPER),
  });
  token = json(result).token as string;
});

afterEach(() => {
  env.razorpay = null;
});

describe('Lambda handler', () => {
  it('serves the API through API Gateway events', async () => {
    const result = await invoke({ path: '/health' });
    expect(result.statusCode).toBe(200);
    expect(json(result)).toEqual({ status: 'ok' });
    expect(env.isLambda).toBe(true);
  });

  it('answers CORS from Express alone, once', async () => {
    const preflight = await invoke({
      method: 'OPTIONS',
      path: '/api/v1/books',
      headers: {
        origin: 'http://localhost:5173',
        'access-control-request-method': 'GET',
      },
    });
    expect(preflight.statusCode).toBe(204);
    expect(preflight.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    // The SAM template must not add a second CORS layer at API Gateway.
    const template = readFileSync(new URL('../../template.yaml', import.meta.url), 'utf8');
    expect(template).not.toMatch(/^\s*(CorsConfiguration|Cors):/m);
  });

  it('puts a gateway-wide request ceiling in front of the API', () => {
    const template = readFileSync(new URL('../../template.yaml', import.meta.url), 'utf8');
    expect(template).toMatch(
      /DefaultRouteSettings:\n\s+ThrottlingRateLimit: !Ref ApiThrottleRateLimit\n\s+ThrottlingBurstLimit: !Ref ApiThrottleBurstLimit/
    );
    expect(template).toMatch(/ApiThrottleRateLimit:\n\s+Type: Number\n\s+Default: 200/);
    expect(template).toMatch(/ApiThrottleBurstLimit:\n\s+Type: Number\n\s+Default: 400/);
  });

  it('schedules the daily R2 photo cleanup on the jobs function', () => {
    const template = readFileSync(new URL('../../template.yaml', import.meta.url), 'utf8');
    expect(template).toMatch(
      /ImageCleanup:\n\s+Type: ScheduleV2\n\s+Properties:\n(?:\s+#.*\n)*\s+ScheduleExpression: rate\(1 day\)\n\s+Input: '\{"job":"image-cleanup"\}'/
    );
  });

  it('schedules the payment check on the jobs function', () => {
    const template = readFileSync(new URL('../../template.yaml', import.meta.url), 'utf8');
    expect(template).toMatch(
      /PaymentReconcile:\n\s+Type: ScheduleV2\n(?:\s+#.*\n)*\s+Properties:\n(?:\s+#.*\n)*\s+ScheduleExpression: rate\(15 minutes\)\n\s+Input: '\{"job":"payment-reconcile"\}'/
    );
  });
});

describe('request id', () => {
  it('answers with the Lambda request id', async () => {
    const result = await invoke({ path: '/health' });
    expect(result.headers?.['x-request-id']).toBe(context.awsRequestId);
  });
});

describe('client IP behind API Gateway', () => {
  it('limits by API Gateway sourceIp; a forged X-Forwarded-For changes nothing', async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      // A different forged address every time.
      expect((await login('203.0.113.50', `10.0.0.${attempt}`)).statusCode).toBe(401);
    }
    expect((await login('203.0.113.50', '1.2.3.4')).statusCode).toBe(429);
    expect((await login('203.0.113.50')).statusCode).toBe(429);

    // Someone else, even claiming to be the blocked client, is unaffected.
    expect((await login('203.0.113.51', '203.0.113.50')).statusCode).toBe(401);
  });
});

describe('work after the response', () => {
  it('finishes background email before the handler returns', async () => {
    // The newsletter is off until the shop switches it on.
    await StoreSettings.create({ ...DEFAULT_SETTINGS, newsletter: { enabled: true } });
    const result = await invoke({
      method: 'POST',
      path: '/api/v1/newsletter/subscribe',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'reader@test.com' }),
    });
    expect(result.statusCode).toBe(200);
    // No waiting here: the 200ms email has already gone.
    expect(sentMail.map((m) => m.to)).toContain('reader@test.com');
    expect(pendingBackgroundTaskCount()).toBe(0);
  });

  it('writes the admin activity log (started on res "finish") before returning', async () => {
    const result = await invoke({
      method: 'POST',
      path: '/api/v1/admin/coupons',
      headers: { 'content-type': 'application/json', ...auth() },
      body: JSON.stringify({
        code: 'WELCOME',
        description: 'Welcome',
        discountType: 'percent',
        value: 10,
      }),
    });
    expect(result.statusCode).toBe(201);
    expect(await AdminActivity.countDocuments({ adminEmail: SUPER.email })).toBe(1);
    expect(pendingBackgroundTaskCount()).toBe(0);
  });
});

describe('binary requests and responses', () => {
  // Every byte value, including CR, LF, NUL and invalid UTF-8.
  const imageBytes = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from(Array.from({ length: 256 }, (_, i) => i)),
    randomBytes(512 * 1024),
  ]);

  it('hands multer an uploaded image byte-for-byte', async () => {
    const { body, contentType } = multipart(
      { caption: JSON.stringify({ en: 'Reading circle' }), eventYear: '2025' },
      { name: 'coverImage', bytes: imageBytes }
    );
    const result = await invoke({
      method: 'POST',
      path: '/api/v1/admin/gallery',
      headers: { 'content-type': contentType, ...auth() },
      body,
      base64: true,
    });

    expect(result.statusCode).toBe(201);
    expect(uploadedBuffers).toHaveLength(1);
    expect(uploadedBuffers[0]!.equals(imageBytes)).toBe(true);
  });

  it('refuses an upload over 4 MB in total with a clear message', async () => {
    const { body, contentType } = multipart(
      { caption: JSON.stringify({ en: 'Too big' }) },
      { name: 'coverImage', bytes: randomBytes(MAX_UPLOAD_TOTAL_BYTES) }
    );
    const result = await invoke({
      method: 'POST',
      path: '/api/v1/admin/gallery',
      headers: { 'content-type': contentType, ...auth() },
      body,
      base64: true,
    });

    expect(result.statusCode).toBe(413);
    expect(json(result)).toEqual({ message: UPLOAD_TOO_LARGE_MESSAGE });
    expect(uploadedBuffers).toHaveLength(0);
  });

  it('returns a PDF receipt intact (base64 to API Gateway)', async () => {
    const book = await Book.create({
      title: { en: 'The Alchemist' },
      description: { en: 'A shepherd boy.' },
      author: 'Paulo Coelho',
      price: 400,
      genre: 'fiction',
      language: 'english',
      stock: 3,
    });
    await Counter.deleteMany({});
    const placed = await invoke({
      method: 'POST',
      path: '/api/v1/orders',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        items: [{ itemType: 'book', itemId: book._id.toString(), quantity: 1 }],
        customerName: 'Mehak',
        customerPhone: '+91-9876543210',
        customerEmail: 'reader@test.com',
        addressLine: 'House 12',
        locality: 'Rajbagh',
        city: 'Srinagar',
        state: 'Jammu and Kashmir',
        pincode: '190001',
      }),
    });
    expect(placed.statusCode).toBe(201);
    const orderId = json(placed)._id as string;
    const paid = await invoke({
      method: 'PATCH',
      path: `/api/v1/admin/orders/${orderId}/payment`,
      headers: { 'content-type': 'application/json', ...auth() },
      body: JSON.stringify({ paymentStatus: 'paid', method: 'upi' }),
    });
    expect(paid.statusCode).toBe(200);

    const receipt = await invoke({
      path: `/api/v1/admin/orders/${orderId}/receipt`,
      headers: { ...auth(), 'accept-encoding': 'gzip' },
    });

    expect(receipt.statusCode).toBe(200);
    expect(receipt.headers['content-type']).toBe('application/pdf');
    expect(receipt.isBase64Encoded).toBe(true);
    let pdf = bodyBytes(receipt);
    if (receipt.headers['content-encoding'] === 'gzip') pdf = gunzipSync(pdf);
    expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(pdf.subarray(-6).toString('latin1')).toContain('%%EOF');
    expect(await Order.countDocuments()).toBe(1);
  });

  it('returns gzip-compressed JSON intact', async () => {
    const result = await invoke({
      path: '/api/v1/docs.json',
      headers: { 'accept-encoding': 'gzip' },
    });
    expect(result.statusCode).toBe(200);
    expect(result.headers['content-encoding']).toBe('gzip');
    expect(result.isBase64Encoded).toBe(true);
    expect(JSON.parse(gunzipSync(bodyBytes(result)).toString('utf8'))).toHaveProperty('openapi');
  });

  it('returns plain JSON as text', async () => {
    const result = await invoke({ path: '/health', headers: { 'accept-encoding': 'identity' } });
    expect(result.isBase64Encoded).toBe(false);
  });
});

describe('Razorpay webhook through API Gateway', () => {
  // Odd spacing, key order and a raw ₹ sign: any re-serialisation of the JSON
  // would change these bytes and break the signature.
  const raw =
    '{ "event":"payment.failed",  "payload":{"payment":{"entity":{"id":"pay_X","order_id":"order_NONE","status":"failed","error_description":"Card ₹ declined \\u20b9"}}} }\n';
  const sign = (body: string) => createHmac('sha256', 'hook_secret').update(body).digest('hex');

  beforeEach(() => {
    env.razorpay = {
      keyId: 'rzp_test_key',
      keySecret: 'test_secret',
      webhookSecret: 'hook_secret',
    };
  });

  it.each([false, true])(
    'checks the signature over the exact bytes (base64=%s)',
    async (base64) => {
      const hook = (body: string, signature: string) =>
        invoke({
          method: 'POST',
          path: '/api/v1/payments/razorpay/webhook',
          headers: { 'content-type': 'application/json', 'x-razorpay-signature': signature },
          body,
          base64,
        });

      const accepted = await hook(raw, sign(raw));
      expect(accepted.statusCode).toBe(200);
      expect(json(accepted)).toEqual({ received: true });

      // One changed byte, or the same JSON re-serialised: refused.
      expect((await hook(raw.replace('₹', 'R'), sign(raw))).statusCode).toBe(400);
      expect((await hook(JSON.stringify(JSON.parse(raw)), sign(raw))).statusCode).toBe(400);
    }
  );
});

describe('Swagger UI', () => {
  it('is left out when API_DOCS=false (prod)', async () => {
    (env as { apiDocs: boolean }).apiDocs = false;
    try {
      const app = await listenForTests(createApp());
      expect((await request(app).get('/api/v1/docs.json')).status).toBe(404);
      expect((await request(app).get('/api/v1/docs/')).status).toBe(404);
    } finally {
      (env as { apiDocs: boolean }).apiDocs = true;
    }
  });
});
