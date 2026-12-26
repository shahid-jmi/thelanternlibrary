import rateLimit, { type Options, type RateLimitRequestHandler } from 'express-rate-limit';
import env from '../../config/env.js';
import { MongoRateLimitStore } from './mongoStore.js';

/**
 * Most limits are off in tests, which would otherwise trip over each other.
 * A test that checks a limit itself sets TEST_RATE_LIMITS=true first.
 */
export const skipInTests = (): boolean =>
  env.nodeEnv === 'test' && process.env.TEST_RATE_LIMITS !== 'true';

/**
 * A rate limiter whose counts live in MongoDB (shared by every server), keyed
 * by req.ip. `name` must be unique per limiter.
 *
 * req.ip is the real client: on Lambda serverless-http sets it from API
 * Gateway's sourceIp (the TCP peer API Gateway saw), so a forged
 * X-Forwarded-For changes nothing.
 */
export const createSharedRateLimiter = (
  name: string,
  options: Partial<Omit<Options, 'store'>>
): RateLimitRequestHandler =>
  rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    ...options,
    store: new MongoRateLimitStore(name),
    // If MongoDB can't be reached, let the request through rather than lock
    // every customer out; the error is still logged by express-rate-limit.
    passOnStoreError: true,
    validate: {
      // API Gateway always adds X-Forwarded-For, but on Lambda we never trust
      // it (trust proxy is off), so the warning would only be noise.
      xForwardedForHeader: !env.isLambda,
    },
  });
