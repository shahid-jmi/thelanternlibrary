import mongoose, { type ConnectOptions } from 'mongoose';
import env from './env.js';

// One MongoClient per process (per Lambda container), reused across requests.
// Concurrent callers share the same in-flight attempt; a failed attempt is
// forgotten so the next call tries again.
//
// Once connected, never call mongoose.connect() again: when the primary is
// briefly unreachable (an Atlas failover, or a Lambda container thawing after
// a freeze) mongoose reports "disconnected", but the driver reconnects on its
// own and mongoose buffers queries until it does. Calling connect() in that
// window makes mongoose open a second MongoClient without closing the first,
// so every blip leaked a whole client (pool + monitoring sockets) and Atlas's
// connection count kept climbing.
let connecting: Promise<void> | null = null;

const connectOptions = (): ConnectOptions =>
  env.isLambda
    ? {
        maxPoolSize: env.mongoMaxPoolSize ?? 3,
        minPoolSize: 0,
        // Close pooled sockets nobody has used for a minute, so a container
        // that wakes after a quiet spell doesn't keep stale ones open.
        maxIdleTimeMS: 60_000,
        // Fail fast inside the 29s API Gateway window instead of hanging.
        serverSelectionTimeoutMS: 5_000,
      }
    : env.mongoMaxPoolSize
      ? { maxPoolSize: env.mongoMaxPoolSize }
      : {};

export const connectDatabase = async (): Promise<void> => {
  // Already open (by us, or by test setup): nothing to do.
  if (mongoose.connection.readyState === 1) return;
  if (!connecting) {
    connecting = mongoose
      .connect(env.mongoUri, connectOptions())
      .then(() => undefined)
      .catch((error: unknown) => {
        connecting = null;
        throw error;
      });
  }
  await connecting;
};

export const disconnectDatabase = async (): Promise<void> => {
  connecting = null;
  await mongoose.disconnect();
};
