import { pino } from 'pino';
import env from '../../config/env.js';
import { currentRequestId } from './requestContext.js';

/** Added to every log line: the Lambda (or local) request it belongs to. */
export const logMixin = (): { requestId?: string } => {
  const requestId = currentRequestId();
  return requestId ? { requestId } : {};
};

const logger = pino({
  level: env.logLevel,
  mixin: logMixin,
  // Pretty printing runs in a worker thread, which a bundled Lambda can't
  // load; CloudWatch wants plain JSON lines anyway.
  ...(env.nodeEnv === 'development' && !env.isLambda
    ? {
        transport: {
          target: 'pino-pretty',
          options: { colorize: true, translateTime: 'SYS:HH:MM:ss' },
        },
      }
    : {}),
});

export default logger;
