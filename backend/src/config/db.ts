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

// Time limits, all well inside the API's 29 seconds:
// - each query or aggregation is stopped by the server after 10 s (maxTimeMS,
//   set for every query below);
// - finding a server, or opening a connection, gives up after 5 s;
// - a connection that hears nothing for 20 s is closed (a backstop for a
//   stalled network; the driver throws the connection away, never reuses it).
// Never set the driver's `timeoutMS`: on driver 6.11–6.21 a timeout from it
// can hand one request's reply to another (GHSA-77w5-j825-v4qm).
export const MONGO_TIMEOUTS = {
  queryMs: 10_000,
  serverSelectionMs: 5_000,
  connectMs: 5_000,
  socketMs: 20_000,
} as const;

mongoose.set('maxTimeMS', MONGO_TIMEOUTS.queryMs);

const timeoutOptions: ConnectOptions = {
  serverSelectionTimeoutMS: MONGO_TIMEOUTS.serverSelectionMs,
  connectTimeoutMS: MONGO_TIMEOUTS.connectMs,
  socketTimeoutMS: MONGO_TIMEOUTS.socketMs,
};

export const poolOptions = (): ConnectOptions =>
  env.isLambda
    ? {
        ...timeoutOptions,
        maxPoolSize: env.mongoMaxPoolSize ?? 3,
        minPoolSize: 0,
        // Close pooled sockets nobody has used for a minute, so a container
        // that wakes after a quiet spell doesn't keep stale ones open.
        maxIdleTimeMS: 60_000,
      }
    : {
        ...timeoutOptions,
        ...(env.mongoMaxPoolSize ? { maxPoolSize: env.mongoMaxPoolSize } : {}),
      };

export interface ConnectDatabaseOptions {
  /**
   * Create each model's collection and indexes once connected (mongoose's
   * autoCreate / autoIndex). On by default. The API Lambda turns it off: with
   * about 60 indexes and a pool of 3 connections, every cold start would
   * otherwise queue the first customer's queries behind those commands. The
   * jobs Lambda, which runs every 2 minutes, keeps it on, so a new index
   * appears within minutes of a deploy.
   */
  manageIndexes?: boolean;
}

export const connectDatabase = async ({
  manageIndexes = true,
}: ConnectDatabaseOptions = {}): Promise<void> => {
  // Already open (by us, or by test setup): nothing to do.
  if (mongoose.connection.readyState === 1) return;
  if (!connecting) {
    connecting = mongoose
      .connect(env.mongoUri, {
        ...poolOptions(),
        ...(manageIndexes ? {} : { autoIndex: false, autoCreate: false }),
      })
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
