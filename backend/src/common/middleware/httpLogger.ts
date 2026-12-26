import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import logger from '../utils/logger.js';
import { currentRequestId } from '../utils/requestContext.js';

// Set when the response emits 'finish', i.e. it was fully handed off.
const responseFinished = Symbol('responseFinished');
type TrackedResponse = Response & { [responseFinished]?: boolean };

// Query values that are secrets: a guest's private order link and the
// one-click unsubscribe links carry ?token=. Logs are kept for weeks and read
// by more people than the customer, so the value never reaches them.
const SECRET_QUERY_PARAMS = ['token'];

/** The URL with each secret query value replaced, e.g. ?token=[REDACTED]. */
export const redactUrl = (url: string): string => {
  const queryStart = url.indexOf('?');
  if (queryStart === -1) return url;
  const params = new URLSearchParams(url.slice(queryStart + 1));
  let changed = false;
  for (const name of SECRET_QUERY_PARAMS) {
    if (params.has(name)) {
      params.set(name, '[REDACTED]');
      changed = true;
    }
  }
  return changed ? `${url.slice(0, queryStart)}?${params.toString()}` : url;
};

export const createHttpLogger = (baseLogger: Logger) => {
  const pinoMiddleware = pinoHttp({
    logger: baseLogger,
    // The same id as every other line of this request (see requestContext).
    genReqId: () => currentRequestId() ?? randomUUID(),
    redact: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-razorpay-signature"]',
      // A renewed customer session travels back in this response header.
      'res.headers["x-session-token"]',
      'res.headers["set-cookie"]',
      ...SECRET_QUERY_PARAMS.map((name) => `req.query.${name}`),
    ],
    serializers: {
      req: (req: { url?: string }) => {
        if (typeof req.url === 'string') req.url = redactUrl(req.url);
        return req;
      },
    },
    customLogLevel(_req, res, err) {
      if (err || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info';
    },
    // pino-http's default message checks res.writableEnded when 'finish'
    // fires. serverless-http (Lambda) emits 'finish' before it sets that flag,
    // so every Lambda request was logged as "request aborted". A response that
    // reached 'finish' was sent; only 'close' without 'finish' is an abort.
    customSuccessMessage(req, res) {
      const finished = (res as TrackedResponse)[responseFinished] || res.writableEnded;
      return !req.readableAborted && finished ? 'request completed' : 'request aborted';
    },
  });

  return (req: Request, res: Response, next: NextFunction) => {
    // Registered before pino-http's own listener, so it runs first.
    res.once('finish', () => {
      (res as TrackedResponse)[responseFinished] = true;
    });
    pinoMiddleware(req, res, next);
  };
};

const httpLogger = createHttpLogger(logger);

export default httpLogger;
