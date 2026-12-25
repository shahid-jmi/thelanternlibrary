import type { S3Client } from '@aws-sdk/client-s3';
import env from './env.js';

let client: S3Client | undefined;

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
  });
  return { client, sdk };
};
