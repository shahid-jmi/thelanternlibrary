import './instrument.js';
import serverless from 'serverless-http';
import * as Sentry from '@sentry/node';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2, Context } from 'aws-lambda';
import createApp from './app.js';
import env from './config/env.js';
import { connectDatabase } from './config/db.js';
import { drainBackgroundTasks } from './common/utils/backgroundTasks.js';
import { runWithRequestId } from './common/utils/requestContext.js';

// Text responses go back as-is; everything else (PDF receipts, images,
// gzip-compressed bodies) is base64-encoded so API Gateway returns the exact
// bytes. Requests need nothing: HTTP API base64-encodes binary bodies and
// serverless-http decodes them before Express (and multer) see them.
const TEXT_TYPE = /^(text\/|application\/(json|javascript|xml)|[^;]*\+(json|xml))/i;

const isBinaryResponse = (headers: Record<string, unknown>): boolean => {
  const encoding = String(headers['content-encoding'] ?? '');
  if (encoding && encoding !== 'identity') return true;
  const type = String(headers['content-type'] ?? '');
  return type !== '' && !TEXT_TYPE.test(type);
};

// Created once per container and reused by every invocation it serves.
const app = createApp();
const serve = serverless(app, { binary: isBinaryResponse });

// Node 24 runtime: async handlers only. The invocation ends when the returned
// promise settles; there is no callback and no
// context.callbackWaitsForEmptyEventLoop (removed in nodejs24.x), so open
// MongoDB sockets and timers never hold the response back.
export const handler = async (
  event: APIGatewayProxyEventV2,
  context: Context
): Promise<APIGatewayProxyResultV2> =>
  // Every log line of this invocation carries its Lambda request id (the
  // API Gateway access log has it as lambdaRequestId).
  runWithRequestId(context.awsRequestId, async () => {
    // Indexes are the jobs function's job (see ConnectDatabaseOptions).
    await connectDatabase({ manageIndexes: false });
    try {
      return (await serve(event, context)) as APIGatewayProxyResultV2;
    } finally {
      // The container freezes once we return: finish emails, alerts and the
      // admin activity log first (each has its own time limit).
      await drainBackgroundTasks();
      if (env.sentryDsn) await Sentry.flush(2_000);
    }
  });
