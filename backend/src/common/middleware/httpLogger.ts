import type { NextFunction, Request, Response } from 'express';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import logger from '../utils/logger.js';

// Set when the response emits 'finish', i.e. it was fully handed off.
const responseFinished = Symbol('responseFinished');
type TrackedResponse = Response & { [responseFinished]?: boolean };

export const createHttpLogger = (baseLogger: Logger) => {
  const pinoMiddleware = pinoHttp({
    logger: baseLogger,
    redact: ['req.headers.authorization', 'req.headers.cookie'],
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
