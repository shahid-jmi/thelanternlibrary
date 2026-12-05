import http, { type Server } from 'node:http';
import type { Express } from 'express';

// supertest's own server listens on every address ("::") but connects to
// 127.0.0.1, so on a machine where another app already holds 127.0.0.1 on
// the random port it picks, requests reach that app instead (random 404s).
// Listening on 127.0.0.1 ourselves means the port is genuinely ours.
export const listenForTests = async (app: Express): Promise<Server> => {
  const server = http.createServer(app);
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  // Never keep the test worker alive.
  server.unref();
  return server;
};
