/**
 * The backend for the Playwright tests (frontend/e2e): this app, on a
 * throwaway in-memory MongoDB, with sample data, Razorpay stubbed and no real
 * email, storage, Sentry or sign-in providers. It refuses to start anywhere
 * near production. Started by frontend/playwright.config.ts; never deploy it.
 *
 *   npm run e2e:server
 */
import { createHash, createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { MongoMemoryServer } from 'mongodb-memory-server';

const fixtures = JSON.parse(
  readFileSync(new URL('../../../frontend/e2e/fixtures.json', import.meta.url), 'utf8')
) as {
  apiPort: number;
  hookPort: number;
  webPort: number;
  admin: { email: string; password: string };
  razorpay: { keyId: string; keySecret: string; webhookSecret: string };
  book: { slug: string; title: string; price: number };
};

if (process.env.NODE_ENV === 'production' || process.env.AWS_LAMBDA_FUNCTION_NAME) {
  throw new Error('The e2e server never runs in production or on Lambda.');
}

const mongod = await MongoMemoryServer.create();
const uri = `${mongod.getUri()}lantern-e2e`;
if (!/^mongodb:\/\/127\.0\.0\.1:\d+\/lantern-e2e$/.test(uri)) {
  throw new Error('The e2e server only uses its own in-memory database.');
}

// Only throwaway values. An empty value counts as unset, and dotenv never
// replaces a variable already set, so nothing from backend/.env leaks in.
Object.assign(process.env, {
  NODE_ENV: 'development',
  LOG_LEVEL: 'warn',
  PORT: String(fixtures.apiPort),
  MONGO_URI: uri,
  JWT_SECRET: createHash('sha256').update(`e2e-${Date.now()}`).digest('hex'),
  CORS_ORIGIN: `http://localhost:${fixtures.webPort}`,
  FRONTEND_URL: `http://localhost:${fixtures.webPort}`,
  R2_ACCOUNT_ID: 'e2e',
  R2_ACCESS_KEY_ID: 'e2e',
  R2_SECRET_ACCESS_KEY: 'e2e',
  R2_BUCKET_NAME: 'e2e',
  R2_PUBLIC_URL: 'https://covers.e2e.example.com',
  SMTP_HOST: '',
  SMTP_PORT: '',
  SMTP_USER: '',
  SMTP_PASSWORD: '',
  JOBS_FUNCTION_NAME: '',
  SENTRY_DSN: '',
  RAZORPAY_KEY_ID: fixtures.razorpay.keyId,
  RAZORPAY_KEY_SECRET: fixtures.razorpay.keySecret,
  RAZORPAY_WEBHOOK_SECRET: fixtures.razorpay.webhookSecret,
  GOOGLE_CLIENT_ID: '',
  FACEBOOK_APP_ID: '',
  FACEBOOK_APP_SECRET: '',
  INSTAGRAM_ACCESS_TOKEN: '',
  INSTAGRAM_USER_ID: '',
  IN_PROCESS_JOBS: 'false',
  TEST_RATE_LIMITS: '',
});

// Razorpay's API, stubbed: orders are made up here, nothing leaves the machine.
let razorpayOrders = 0;
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.startsWith('https://api.razorpay.com/')) return realFetch(input, init);
  const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200 });
  if (url.endsWith('/orders') && init?.method === 'POST') {
    razorpayOrders += 1;
    const body = JSON.parse(String(init.body)) as { amount: number };
    return json({ id: `order_E2E${razorpayOrders}`, amount: body.amount, currency: 'INR' });
  }
  if (url.includes('/payments')) return json({ items: [] });
  return new Response('{}', { status: 404 });
}) as typeof fetch;

const { connectDatabase } = await import('../config/db.js');
await import('../common/models/allModels.js');
await connectDatabase();
const { default: createApp } = await import('../app.js');
const { default: logger } = await import('../common/utils/logger.js');
const { hashPassword } = await import('../common/utils/passwordHash.js');
const { default: Admin } = await import('../modules/admin-auth/admin.model.js');
const { default: Book } = await import('../modules/books/book.model.js');
const { default: StoreSettings, DEFAULT_SETTINGS } =
  await import('../modules/settings/settings.model.js');
const { PLACEHOLDER_COVER_URL } = await import('../common/services/cover-image.service.js');

await StoreSettings.findOneAndUpdate(
  { key: 'store' },
  { ...DEFAULT_SETTINGS, cod: { enabled: true, fee: 0, maxOrderTotal: null, localOnly: false } },
  { upsert: true }
);
await Book.create({
  title: { en: fixtures.book.title },
  slug: fixtures.book.slug,
  description: { en: 'A shepherd boy goes looking for treasure.' },
  author: 'Paulo Coelho',
  price: fixtures.book.price,
  genre: 'fiction',
  language: 'english',
  coverImage: { url: PLACEHOLDER_COVER_URL, key: null },
  isAvailable: true,
  stock: 20,
});
await Admin.create({
  email: fixtures.admin.email,
  passwordHash: await hashPassword(fixtures.admin.password),
  role: 'super_admin',
  isActive: true,
  passwordChangedAt: new Date(),
});

// Without SMTP the sign-up code is only logged (on a developer machine). Keep
// the last one per address, for the tests to read from the hook port.
const codes = new Map<string, string>();
const warn = logger.warn.bind(logger);
logger.warn = ((first: unknown, ...rest: unknown[]) => {
  const fields = first as { to?: string; code?: string } | undefined;
  if (fields && typeof fields === 'object' && fields.to && fields.code) {
    codes.set(fields.to.toLowerCase(), fields.code);
  }
  return (warn as (...args: unknown[]) => void)(first, ...rest);
}) as typeof logger.warn;

createApp().listen(fixtures.apiPort, '127.0.0.1');

// Test-only helpers, on their own port: the last emailed code, and the
// checkout signature Razorpay would give for a stubbed payment.
createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', `http://localhost:${fixtures.webPort}`);
  if (url.pathname === '/code') {
    res.end(JSON.stringify({ code: codes.get(url.searchParams.get('email') ?? '') ?? null }));
    return;
  }
  if (url.pathname === '/sign') {
    const orderId = url.searchParams.get('order') ?? '';
    const paymentId = `pay_E2E${Date.now()}`;
    const signature = createHmac('sha256', fixtures.razorpay.keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    res.end(
      JSON.stringify({
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: signature,
      })
    );
    return;
  }
  res.statusCode = 404;
  res.end('{}');
}).listen(fixtures.hookPort, '127.0.0.1');

console.log(`e2e backend ready on http://127.0.0.1:${fixtures.apiPort}`);
