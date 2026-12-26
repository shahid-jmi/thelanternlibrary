import type { S3Client } from '@aws-sdk/client-s3';
import env from './env.js';

let client: S3Client | undefined;

// The SDK has no request time limit by default and tries 3 times. Resized
// photos upload in well under a second; at worst two tries of 3 s + 8 s end
// inside the API's 29 seconds instead of hanging until Lambda stops it.
export const R2_CLIENT_LIMITS = {
  maxAttempts: 2,
  // Without throwOnRequestTimeout the SDK only logs a warning and keeps waiting.
  requestHandler: { connectionTimeout: 3_000, requestTimeout: 8_000, throwOnRequestTimeout: true },
} as const;

/**
 * The S3 SDK and a client for Cloudflare R2, loaded on first use: only image
 * uploads and deletes need them, so other requests' cold starts skip the SDK.
 */
export const r2 = async () => {
  const sdk = await import('@aws-sdk/client-s3');
  client ??= new sdk.S3Client({
    region: 'auto',
    endpoint: `https://${env.r2AccountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: env.r2AccessKeyId,
      secretAccessKey: env.r2SecretAccessKey,
    },
    ...R2_CLIENT_LIMITS,
  });
  return { client, sdk };
};
