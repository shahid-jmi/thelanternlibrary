// Smoke test for the esbuild bundle itself (not the TypeScript sources):
// builds it for this machine, then calls the bundled handlers with API Gateway
// events against a throwaway in-memory MongoDB. Catches what unit tests can't:
// missing require shims, files a bundled package can't find, font paths.
//
// Usage (from backend/): node scripts/smoke-lambda.mjs
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { MongoClient } from 'mongodb';
import argon2 from 'argon2';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, '.lambda-smoke');
execFileSync('node', [path.join(root, 'scripts/build-lambda.mjs'), out, '--host'], {
  stdio: 'inherit',
});

const mongod = await MongoMemoryServer.create();
const uri = `${mongod.getUri()}lantern-smoke`;

// Only throwaway values: nothing here reaches a real service.
Object.assign(process.env, {
  AWS_LAMBDA_FUNCTION_NAME: 'lantern-api-smoke',
  LAMBDA_TASK_ROOT: out,
  NODE_ENV: 'development',
  LOG_LEVEL: 'warn',
  MONGO_URI: uri,
  JWT_SECRET: 'smoke-test-secret-smoke-test-secret-smoke',
  CORS_ORIGIN: 'http://localhost:5173',
  R2_ACCOUNT_ID: 'smoke',
  R2_ACCESS_KEY_ID: 'smoke',
  R2_SECRET_ACCESS_KEY: 'smoke',
  R2_BUCKET_NAME: 'smoke',
  R2_PUBLIC_URL: 'https://covers.smoke.example.com',
  SMTP_PORT: '',
});

const db = new MongoClient(uri);
await db.connect();
await db
  .db()
  .collection('admins')
  .insertOne({
    email: 'smoke@test.com',
    passwordHash: await argon2.hash('smoke-pass-1', {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    }),
    role: 'super_admin',
    isActive: true,
    tokenVersion: 0,
    mustChangePassword: false,
  });
const bookId = (
  await db
    .db()
    .collection('books')
    .insertOne({
      title: { en: 'The Alchemist' },
      description: { en: 'A shepherd boy.' },
      author: 'Paulo Coelho',
      slug: 'the-alchemist',
      price: 400,
      genre: 'fiction',
      language: 'english',
      stock: 3,
      isAvailable: true,
      images: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    })
).insertedId.toString();

const api = await import(pathToFileURL(path.join(out, 'lambda.mjs')).href);
const jobs = await import(pathToFileURL(path.join(out, 'jobs.mjs')).href);

const call = async (method, rawPath, { headers = {}, body } = {}) => {
  const result = await api.handler(
    {
      version: '2.0',
      routeKey: '$default',
      rawPath,
      rawQueryString: '',
      headers: { host: 'smoke.example.com', ...headers },
      requestContext: {
        http: { method, path: rawPath, protocol: 'HTTP/1.1', sourceIp: '198.51.100.9' },
        requestId: 'smoke',
        stage: '$default',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      isBase64Encoded: false,
    },
    { awsRequestId: 'smoke' }
  );
  const bytes = Buffer.from(result.body ?? '', result.isBase64Encoded ? 'base64' : 'utf8');
  return { ...result, bytes };
};

const json = { 'content-type': 'application/json' };
const checks = [];
const check = (name, fn) => checks.push([name, fn]);

let token = '';
check('health', async () => {
  const r = await call('GET', '/health');
  assert.equal(r.statusCode, 200);
});
check('database read', async () => {
  const r = await call('GET', '/api/v1/books');
  assert.equal(r.statusCode, 200);
});
check('admin sign-in (argon2 native binary, JWT)', async () => {
  const r = await call('POST', '/api/v1/admin/auth/login', {
    headers: json,
    body: { email: 'smoke@test.com', password: 'smoke-pass-1' },
  });
  assert.equal(r.statusCode, 200, r.bytes.toString());
  token = JSON.parse(r.bytes.toString()).token;
});
check('Swagger UI files from disk', async () => {
  const r = await call('GET', '/api/v1/docs/swagger-ui.css');
  assert.equal(r.statusCode, 200);
  assert.ok(r.bytes.length > 1000);
});
check('PDF receipt (pdfkit + bundled fonts)', async () => {
  const placed = await call('POST', '/api/v1/orders', {
    headers: json,
    body: {
      items: [{ itemType: 'book', itemId: bookId, quantity: 1 }],
      customerName: 'Mehak',
      customerPhone: '+91-9876543210',
      addressLine: 'House 12',
      locality: 'Rajbagh',
      city: 'Srinagar',
      state: 'Jammu and Kashmir',
      pincode: '190001',
    },
  });
  assert.equal(placed.statusCode, 201, placed.bytes.toString());
  const id = JSON.parse(placed.bytes.toString())._id;
  const auth = { authorization: `Bearer ${token}` };
  const paid = await call('PATCH', `/api/v1/admin/orders/${id}/payment`, {
    headers: { ...json, ...auth },
    body: { paymentStatus: 'paid', method: 'upi' },
  });
  assert.equal(paid.statusCode, 200, paid.bytes.toString());
  const pdf = await call('GET', `/api/v1/admin/orders/${id}/receipt`, { headers: auth });
  assert.equal(pdf.statusCode, 200, pdf.bytes.toString());
  assert.equal(pdf.isBase64Encoded, true);
  assert.equal(pdf.bytes.subarray(0, 5).toString('latin1'), '%PDF-');
  // The receipt embeds EB Garamond (it has the ₹ sign the built-in fonts lack).
  assert.match(pdf.bytes.toString('latin1'), /EBGaramond/);
});
check('jobs function: order expiry', async () => {
  const r = await jobs.handler({ job: 'order-expiry' });
  assert.deepEqual(r, { job: 'order-expiry', count: 0 });
});
check('jobs function: cart reminders', async () => {
  const r = await jobs.handler({ job: 'cart-reminders' });
  assert.deepEqual(r, { job: 'cart-reminders', count: 0 });
});

let failed = 0;
for (const [name, fn] of checks) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`  ✗ ${name}\n    ${error.message}`);
  }
}

await db.close();
await mongod.stop();
console.log(failed ? `${failed} smoke check(s) failed` : 'All smoke checks passed');
process.exit(failed ? 1 : 0);
