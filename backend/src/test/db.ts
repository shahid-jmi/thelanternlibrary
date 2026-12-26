import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { drainBackgroundTasks } from '../common/utils/backgroundTasks.js';

let mongod: MongoMemoryServer | undefined;

export const startTestDatabase = async (): Promise<void> => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
};

export const stopTestDatabase = async (): Promise<void> => {
  // Writes that run after a response (the admin activity log, emails) would
  // otherwise hit a closed connection and fail the run as unhandled errors.
  await drainBackgroundTasks();
  // Each model builds its indexes in the background once first used; a short
  // test file can finish before that does.
  await Promise.allSettled(mongoose.modelNames().map((name) => mongoose.model(name).init()));
  await mongoose.disconnect();
  await mongod?.stop();
};

export const clearTestDatabase = async (): Promise<void> => {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((collection) => collection.deleteMany({})));
};
