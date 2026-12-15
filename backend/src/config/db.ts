import mongoose, { type ConnectOptions } from 'mongoose';
import env from './env.js';

// One connection per process (per Lambda container), reused across requests.
// Concurrent callers share the same in-flight attempt; a failed attempt is
// forgotten so the next call tries again.
let connecting: Promise<void> | null = null;

const connectOptions = (): ConnectOptions =>
  env.isLambda
    ? {
        maxPoolSize: env.mongoMaxPoolSize ?? 3,
        minPoolSize: 0,
        // Fail fast inside the 29s API Gateway window instead of hanging.
        serverSelectionTimeoutMS: 5_000,
      }
    : env.mongoMaxPoolSize
      ? { maxPoolSize: env.mongoMaxPoolSize }
      : {};

export const connectDatabase = async (): Promise<void> => {
  // 1 = connected. Anything else after an earlier success (0 disconnected,
  // 3 disconnecting) means the connection dropped: start a fresh one.
  if (mongoose.connection.readyState === 1) return;
  if (mongoose.connection.readyState !== 2) connecting = null;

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
