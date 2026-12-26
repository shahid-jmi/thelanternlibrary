import express, { type Request, type Response, type Router } from 'express';
import { endSession } from '../../common/sessions/sessions.js';
import { createSharedRateLimiter } from '../../common/rateLimit/createRateLimiter.js';
import validate from '../../common/middleware/validate.js';
import { authenticateAdminForPasswordChange } from '../../common/middleware/authenticateAdmin.js';
import asyncHandler from '../../common/utils/asyncHandler.js';
import { changePassword, forgotPassword, login, resetPassword } from './auth.controller.js';
import {
  changePasswordBodySchema,
  forgotPasswordBodySchema,
  loginBodySchema,
  resetPasswordBodySchema,
} from './auth.validators.js';

// Counted in MongoDB, so the limit holds across every server/Lambda container.
const loginRateLimiter = createSharedRateLimiter('admin-login', {
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  message: { message: 'Too many login attempts, please try again later.' },
});

// Generous enough for a genuine forgotten password (a couple of retries for
// typos), tight enough to blunt email-bombing an admin's inbox.
const forgotPasswordRateLimiter = createSharedRateLimiter('admin-forgot-password', {
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: { message: 'Too many password reset requests, please try again later.' },
});

// The reset token itself is unguessable (256 bits), so this is defense in
// depth rather than the primary control.
const resetPasswordRateLimiter = createSharedRateLimiter('admin-reset-password', {
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: { message: 'Too many attempts, please try again later.' },
});

const router: Router = express.Router();

router.post('/login', loginRateLimiter, validate({ body: loginBodySchema }), asyncHandler(login));

router.post(
  '/change-password',
  authenticateAdminForPasswordChange,
  validate({ body: changePasswordBodySchema }),
  asyncHandler(changePassword)
);

// Ends this browser's session only; other devices stay signed in. Allowed
// while a temporary password is pending, so the admin can still sign out.
router.post(
  '/logout',
  authenticateAdminForPasswordChange,
  asyncHandler(async (req: Request, res: Response) => {
    await endSession(req.session!.token, req.session!.exp);
    res.json({ message: 'Signed out' });
  })
);

router.post(
  '/forgot-password',
  forgotPasswordRateLimiter,
  validate({ body: forgotPasswordBodySchema }),
  asyncHandler(forgotPassword)
);

router.post(
  '/reset-password',
  resetPasswordRateLimiter,
  validate({ body: resetPasswordBodySchema }),
  asyncHandler(resetPassword)
);

export default router;
