import type { LambdaClient } from '@aws-sdk/client-lambda';
import env from '../../config/env.js';
import logger from '../../common/utils/logger.js';
import { runInBackground } from '../../common/utils/backgroundTasks.js';
import type { JobEvent, PasswordResetAudience, QueuedMail } from './jobs.types.js';

type Invoke = (event: JobEvent) => Promise<void>;

// An async invoke answers in milliseconds; if Lambda doesn't, the caller falls
// back to doing the work itself, so give up quickly.
export const JOBS_CLIENT_LIMITS = {
  maxAttempts: 2,
  // Without throwOnRequestTimeout the SDK only logs a warning and keeps waiting.
  requestHandler: { connectionTimeout: 1_000, requestTimeout: 3_000, throwOnRequestTimeout: true },
} as const;

// Async ("Event") invocation: Lambda queues it and answers at once, whatever
// the payload holds, so the time it takes says nothing about the account.
const invokeJobsFunction: Invoke = async (event) => {
  const sdk = await import('@aws-sdk/client-lambda');
  client ??= new sdk.LambdaClient(JOBS_CLIENT_LIMITS);
  const result = await client.send(
    new sdk.InvokeCommand({
      FunctionName: env.jobsFunctionName!,
      InvocationType: 'Event',
      Payload: Buffer.from(JSON.stringify(event)),
    })
  );
  if (result.StatusCode !== 202) {
    throw new Error(`Jobs function invoke returned ${result.StatusCode}`);
  }
};

let client: LambdaClient | undefined;
let invoke: Invoke = invokeJobsFunction;

/** Tests only: replace the Lambda call. */
export const setJobInvokerForTests = (replacement: Invoke | null): void => {
  invoke = replacement ?? invokeJobsFunction;
};

/**
 * Starts a password reset without looking the account up here. On Lambda
 * (JOBS_FUNCTION_NAME set) every request async-invokes the jobs function,
 * which does the lookup; elsewhere `runLocally` runs off the response path.
 * Either way the caller always sends the same response.
 */
export const dispatchPasswordReset = async (
  audience: PasswordResetAudience,
  email: string,
  runLocally: (email: string) => Promise<void>
): Promise<void> => {
  if (!env.jobsFunctionName) {
    runInBackground(() => runLocally(email), `Failed to issue ${audience} password reset`);
    return;
  }
  try {
    await invoke({ job: 'password-reset', audience, email });
  } catch (error) {
    // Same response regardless: a failed hand-off is logged, never revealed.
    logger.error({ err: error, audience }, 'Failed to queue password reset');
  }
};

// Lambda's limit for an async invocation payload is 256 KB; anything near it
// is sent from the API instead.
const MAX_QUEUED_MAIL_BYTES = 240_000;

/**
 * Hands a ready-made email to the jobs function, so the request that caused
 * it (placing an order, a status change…) answers without waiting on SMTP.
 * Returns false when there is no jobs function (local dev, tests), the email
 * is too big to queue, or the hand-off failed: the caller then sends it itself.
 */
export const queueEmail = async (message: QueuedMail): Promise<boolean> => {
  if (!env.jobsFunctionName) return false;
  const event: JobEvent = { job: 'send-email', message };
  if (Buffer.byteLength(JSON.stringify(event)) > MAX_QUEUED_MAIL_BYTES) return false;
  try {
    await invoke(event);
    return true;
  } catch (error) {
    // Nothing about the email is logged (its subject can carry a name).
    logger.error({ err: error }, 'Failed to queue email; sending it here');
    return false;
  }
};
