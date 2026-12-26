import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import createApp from '../app.js';
import logger from '../common/utils/logger.js';
import { listenForTests } from './server.js';

// Only the shop's own sites may read the API from a browser. Anyone else's
// Origin gets an ordinary answer without CORS headers, not a server error.
const app = await listenForTests(createApp());

describe('CORS', () => {
  it('answers a disallowed origin normally, without CORS headers, and logs no error', async () => {
    const error = vi.spyOn(logger, 'error');
    const response = await request(app).get('/health').set('Origin', 'https://evil.example');
    expect(response.status).toBe(200);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('refuses a disallowed preflight without granting anything', async () => {
    const response = await request(app)
      .options('/api/v1/customer/me')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'GET')
      .set('Access-Control-Request-Headers', 'authorization');
    expect(response.status).not.toBe(500);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('still allows the configured site', async () => {
    const response = await request(app).get('/health').set('Origin', 'http://localhost:5173');
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });
});
