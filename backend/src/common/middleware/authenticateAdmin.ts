import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import env from '../../config/env.js';
import UnauthorizedError from '../errors/UnauthorizedError.js';
import * as adminRepository from '../../modules/admin-auth/admin.repository.js';
import type { AdminTokenPayload } from '../../modules/admin-auth/auth.service.js';
import ForbiddenError from '../errors/ForbiddenError.js';
import { isSessionEnded } from '../sessions/sessions.js';
import {
  isTemporaryPasswordExpired,
  PASSWORD_CHANGE_REQUIRED,
  TEMPORARY_PASSWORD_EXPIRED_MESSAGE,
} from '../../modules/admin-auth/temporaryPassword.js';

interface AuthenticateAdminOptions {
  // Only the change-password route sets this: an admin still on a temporary
  // password may reach it, and nothing else.
  allowPendingPasswordChange?: boolean;
}

const createAuthenticateAdmin =
  ({ allowPendingPasswordChange = false }: AuthenticateAdminOptions = {}) =>
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const authHeader = req.header('Authorization');

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new UnauthorizedError('No token, authorization denied'));
      return;
    }

    const token = authHeader.slice('Bearer '.length);

    let decoded: AdminTokenPayload;

    try {
      decoded = jwt.verify(token, env.jwtSecret) as AdminTokenPayload;
    } catch {
      next(new UnauthorizedError('Token is not valid'));
      return;
    }

    let admin;

    try {
      admin = await adminRepository.findByIdLean(decoded.sub);
    } catch {
      next(new UnauthorizedError('Token is not valid'));
      return;
    }

    if (!admin || !admin.isActive || admin.tokenVersion !== decoded.tv) {
      next(new UnauthorizedError('Token is not valid'));
      return;
    }

    // Signed out of this session (other sessions are untouched).
    if (await isSessionEnded(token)) {
      next(new UnauthorizedError('Token is not valid'));
      return;
    }

    if (isTemporaryPasswordExpired(admin)) {
      next(new UnauthorizedError(TEMPORARY_PASSWORD_EXPIRED_MESSAGE));
      return;
    }

    if (admin.mustChangePassword && !allowPendingPasswordChange) {
      next(new ForbiddenError('Set a new password before continuing', PASSWORD_CHANGE_REQUIRED));
      return;
    }

    req.admin = { id: admin._id.toString(), role: admin.role, email: admin.email };
    req.session = { token, exp: (decoded as { exp?: number }).exp };
    next();
  };

const authenticateAdmin = createAuthenticateAdmin();

/** For POST /admin/auth/change-password only. */
export const authenticateAdminForPasswordChange = createAuthenticateAdmin({
  allowPendingPasswordChange: true,
});

export default authenticateAdmin;
