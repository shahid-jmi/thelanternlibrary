import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

// The id of the Lambda invocation (or, locally, of the request) being worked
// on, so every log line it writes, background work included, can be found
// together. lambda.ts and jobs.ts start it with the Lambda request id.
const storage = new AsyncLocalStorage<{ requestId: string }>();

export const runWithRequestId = <T>(requestId: string, work: () => T): T =>
  storage.run({ requestId }, work);

export const currentRequestId = (): string | undefined => storage.getStore()?.requestId;

/**
 * Express: gives every request an id (the Lambda one if there is one, else a
 * new UUID), sends it back as X-Request-Id, and keeps it for the logs.
 */
export const requestIdMiddleware = (_req: Request, res: Response, next: NextFunction): void => {
  const existing = currentRequestId();
  const requestId = existing ?? randomUUID();
  res.setHeader('X-Request-Id', requestId);
  if (existing) next();
  else runWithRequestId(requestId, next);
};
