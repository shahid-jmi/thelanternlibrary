import 'dotenv/config';
import { z } from 'zod';

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGO_URI: z.string().min(1, 'MONGO_URI must be set'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  CORS_ORIGIN: z.string().optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).optional(),
  LOG_LEVEL: z.enum(LOG_LEVELS).optional(),
  SENTRY_DSN: z.string().optional(),
  R2_ACCOUNT_ID: z.string().min(1, 'R2_ACCOUNT_ID must be set'),
  R2_ACCESS_KEY_ID: z.string().min(1, 'R2_ACCESS_KEY_ID must be set'),
  R2_SECRET_ACCESS_KEY: z.string().min(1, 'R2_SECRET_ACCESS_KEY must be set'),
  R2_BUCKET_NAME: z.string().min(1, 'R2_BUCKET_NAME must be set'),
  R2_PUBLIC_URL: z.string().min(1, 'R2_PUBLIC_URL must be set'),
  FRONTEND_URL: z.string().optional(),
  API_URL: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  FACEBOOK_APP_ID: z.string().optional(),
  FACEBOOK_APP_SECRET: z.string().optional(),
  INSTAGRAM_ACCESS_TOKEN: z.string().optional(),
  INSTAGRAM_USER_ID: z.string().optional(),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  // server.ts runs the order-expiry and cart-reminder timers inside the API
  // process. Set to "false" to switch them off (Lambda uses schedules instead).
  IN_PROCESS_JOBS: z.enum(['true', 'false']).optional(),
  // Set on Lambda: password resets are handed to this function (async invoke).
  JOBS_FUNCTION_NAME: z.string().optional(),
  MONGO_MAX_POOL_SIZE: z.coerce.number().int().positive().optional(),
  // Swagger UI at /api/v1/docs. On unless set to "false".
  API_DOCS: z.enum(['true', 'false']).optional(),
  BACKGROUND_TASK_TIMEOUT_MS: z.coerce.number().int().positive().optional(),
});

// An empty variable counts as unset. CloudFormation can't leave a Lambda
// variable out, so optional settings arrive as "" there.
const parsed = envSchema.safeParse(
  Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== ''))
);

if (!parsed.success) {
  const problems = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment configuration:\n${problems}`);
}

const raw = parsed.data;

// Set by the Lambda runtime in every function.
const isLambda = Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);

const parseOrigins = (value: string | undefined): string[] => {
  if (!value) {
    return [];
  }

  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

const corsOrigins = parseOrigins(raw.CORS_ORIGIN);

// Fail closed: a production deploy must state its allowed origins explicitly.
if (raw.NODE_ENV === 'production' && corsOrigins.length === 0) {
  throw new Error(
    'CORS_ORIGIN must be set in production (comma-separated list of allowed origins)'
  );
}

if (corsOrigins.length === 0) {
  corsOrigins.push('http://localhost:5173');
}

const smtp =
  raw.SMTP_HOST && raw.SMTP_PORT
    ? {
        host: raw.SMTP_HOST,
        port: raw.SMTP_PORT,
        user: raw.SMTP_USER,
        password: raw.SMTP_PASSWORD,
        from: raw.SMTP_FROM ?? 'The Lantern Library <no-reply@lanternlibrary.com>',
      }
    : null;

const env = {
  nodeEnv: raw.NODE_ENV,
  port: raw.PORT,
  mongoUri: raw.MONGO_URI,
  jwtSecret: raw.JWT_SECRET,
  corsOrigins,
  // Number of reverse proxies in front of the app, so req.ip (and with it the
  // rate limiters) sees the real client instead of the last proxy. On Lambda,
  // req.ip is API Gateway's sourceIp (set by serverless-http), so no forwarded
  // header is ever trusted there. Anywhere else it must be set to exactly the
  // number of proxies in front: too high and clients can fake their IP with
  // X-Forwarded-For and dodge every rate limit. Unset = trust none.
  trustProxy: raw.TRUST_PROXY ?? 0,
  isLambda,
  inProcessJobs: raw.IN_PROCESS_JOBS !== 'false',
  jobsFunctionName: raw.JOBS_FUNCTION_NAME || null,
  // Lambda: few connections per container (many containers may run at once).
  mongoMaxPoolSize: raw.MONGO_MAX_POOL_SIZE ?? (isLambda ? 3 : null),
  apiDocs: raw.API_DOCS !== 'false',
  backgroundTaskTimeoutMs: raw.BACKGROUND_TASK_TIMEOUT_MS ?? 10_000,
  logLevel: raw.LOG_LEVEL ?? (raw.NODE_ENV === 'test' ? 'silent' : 'info'),
  sentryDsn: raw.SENTRY_DSN,
  r2AccountId: raw.R2_ACCOUNT_ID,
  r2AccessKeyId: raw.R2_ACCESS_KEY_ID,
  r2SecretAccessKey: raw.R2_SECRET_ACCESS_KEY,
  r2BucketName: raw.R2_BUCKET_NAME,
  r2PublicUrl: raw.R2_PUBLIC_URL,
  frontendUrl: raw.FRONTEND_URL ?? 'http://localhost:5173',
  // The API's own public address, without /api/v1. Mail apps POST to it for
  // one-click unsubscribe; unset = emails offer only the unsubscribe page.
  apiUrl: raw.API_URL?.replace(/\/+$/, '') || null,
  smtp,
  // OAuth client ID for "Sign in with Google". Unset = the endpoint is off.
  googleClientId: raw.GOOGLE_CLIENT_ID || null,
  // "Continue with Facebook" needs both. Unset = the endpoints are off.
  facebook:
    raw.FACEBOOK_APP_ID && raw.FACEBOOK_APP_SECRET
      ? { appId: raw.FACEBOOK_APP_ID, appSecret: raw.FACEBOOK_APP_SECRET }
      : null,
  // Online payments. With the key id and secret set, checkout takes
  // payment on the site; unset, pay-first orders are refused (only cash on
  // delivery and orders covered by a gift card can be placed).
  // The webhook secret is needed for Razorpay's server-to-server updates.
  razorpay:
    raw.RAZORPAY_KEY_ID && raw.RAZORPAY_KEY_SECRET
      ? {
          keyId: raw.RAZORPAY_KEY_ID,
          keySecret: raw.RAZORPAY_KEY_SECRET,
          webhookSecret: raw.RAZORPAY_WEBHOOK_SECRET || null,
        }
      : (null as { keyId: string; keySecret: string; webhookSecret: string | null } | null),
  // Homepage Instagram feed. Both values are needed; with either unset the
  // feed endpoint returns no posts and the storefront shows placeholder tiles.
  instagram:
    raw.INSTAGRAM_ACCESS_TOKEN && raw.INSTAGRAM_USER_ID
      ? { accessToken: raw.INSTAGRAM_ACCESS_TOKEN, userId: raw.INSTAGRAM_USER_ID }
      : null,
} as const;

export type Env = typeof env;

export default env;
