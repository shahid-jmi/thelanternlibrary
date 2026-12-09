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
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const problems = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment configuration:\n${problems}`);
}

const raw = parsed.data;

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
  // rate limiters) sees the real client instead of the last proxy. On Render
  // every request passes Cloudflare → Render edge → Render internal proxy.
  trustProxy: raw.TRUST_PROXY ?? (raw.NODE_ENV === 'production' ? 3 : 0),
  logLevel: raw.LOG_LEVEL ?? (raw.NODE_ENV === 'test' ? 'silent' : 'info'),
  sentryDsn: raw.SENTRY_DSN,
  r2AccountId: raw.R2_ACCOUNT_ID,
  r2AccessKeyId: raw.R2_ACCESS_KEY_ID,
  r2SecretAccessKey: raw.R2_SECRET_ACCESS_KEY,
  r2BucketName: raw.R2_BUCKET_NAME,
  r2PublicUrl: raw.R2_PUBLIC_URL,
  frontendUrl: raw.FRONTEND_URL ?? 'http://localhost:5173',
  smtp,
  // OAuth client ID for "Sign in with Google". Unset = the endpoint is off.
  googleClientId: raw.GOOGLE_CLIENT_ID || null,
  // "Continue with Facebook" needs both. Unset = the endpoints are off.
  facebook:
    raw.FACEBOOK_APP_ID && raw.FACEBOOK_APP_SECRET
      ? { appId: raw.FACEBOOK_APP_ID, appSecret: raw.FACEBOOK_APP_SECRET }
      : null,
  // Homepage Instagram feed. Both values are needed; with either unset the
  // feed endpoint returns no posts and the storefront shows placeholder tiles.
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
  instagram:
    raw.INSTAGRAM_ACCESS_TOKEN && raw.INSTAGRAM_USER_ID
      ? { accessToken: raw.INSTAGRAM_ACCESS_TOKEN, userId: raw.INSTAGRAM_USER_ID }
      : null,
} as const;

export type Env = typeof env;

export default env;
