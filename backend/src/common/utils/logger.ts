import { pino } from 'pino';
import env from '../../config/env.js';

const logger = pino({
  level: env.logLevel,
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
