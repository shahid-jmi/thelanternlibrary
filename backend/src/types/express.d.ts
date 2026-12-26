import type { AdminRole } from '../modules/admins/admin.constants.js';

declare global {
  namespace Express {
    interface Request {
      admin?: { id: string; role: AdminRole; email: string };
      customer?: { id: string; email: string };
      // The signed-in session's own token and its JWT expiry (seconds), for
      // signing out just this session.
      session?: { token: string; exp: number | undefined };
    }
  }
}

export {};
