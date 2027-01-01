import { endSession } from '../../common/sessions/sessions.js';
import express, { type Request, type Response, type Router } from 'express';
import { createSharedRateLimiter, skipInTests } from '../../common/rateLimit/createRateLimiter.js';
import { z } from 'zod';
import asyncHandler from '../../common/utils/asyncHandler.js';
import validate from '../../common/middleware/validate.js';
import { authenticateCustomer } from '../../common/middleware/authenticateCustomer.js';
import * as customerService from './customer.service.js';
import * as orderService from '../orders/order.service.js';
import * as newsletterService from '../newsletter/newsletter.service.js';
import { getCustomerWelcomeOffer } from '../coupons/welcomeOffer.js';
import { unsubscribeCartRemindersByToken } from './cartReminder.service.js';
import {
  cancelMyOrderBodySchema,
  requestReturnBodySchema,
  type CancelMyOrderInput,
  type RequestReturnInput,
} from '../orders/order.validators.js';
import * as cartService from './customer.cart.js';
import { deleteMyAccount } from './customer.admin.js';
import * as wishlistService from './customer.wishlist.js';
import {
  addressBodySchema,
  addressIdParamsSchema,
  cartBodySchema,
  changePasswordBodySchema,
  emailCodeBodySchema,
  resendCodeBodySchema,
  deleteMyAccountBodySchema,
  customerOrderParamsSchema,
  facebookBodySchema,
  facebookCompleteBodySchema,
  forgotPasswordBodySchema,
  googleBodySchema,
  listCustomerOrdersQuerySchema,
  loginBodySchema,
  registerBodySchema,
  resetPasswordBodySchema,
  tokenBodySchema,
  updateProfileBodySchema,
  wishlistBodySchema,
  type AddressInput,
  type CartInput,
  type ChangePasswordInput,
  type DeleteMyAccountInput,
  type ListCustomerOrdersQuery,
  type LoginInput,
  type RegisterInput,
  type SignInIntent,
  type UpdateProfileInput,
  type WishlistInput,
} from './customer.validators.js';

// Sign-in and password-reset limits are counted in MongoDB, so they hold
// across every server/Lambda container.
const sharedLimiter = (
  name: string,
  limit: number,
  message: string,
  skipSuccessfulRequests = false
) =>
  createSharedRateLimiter(name, {
    windowMs: 15 * 60 * 1000,
    limit,
    skipSuccessfulRequests,
    skip: skipInTests,
    message: { message },
  });

const loginLimiter = sharedLimiter(
  'customer-login',
  10,
  'Too many sign-in attempts. Please try again later.',
  true
);
// Raised from 5: a family or office sharing one connection can sign up.
const registerLimiter = sharedLimiter(
  'customer-register',
  20,
  'Too many sign-ups from this connection. Please try again later.'
);
const emailLimiter = sharedLimiter(
  'customer-email',
  5,
  'Too many emails requested. Please try again later.'
);
const tokenLimiter = sharedLimiter(
  'customer-token',
  20,
  'Too many attempts. Please try again later.',
  true
);

const customerId = (req: Request): string => req.customer!.id;

export const createCustomerRouter = (): Router => {
  const router = express.Router();

  // ── Public ──
  router.post(
    '/register',
    registerLimiter,
    validate({ body: registerBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.status(201).json(await customerService.register(req.body as RegisterInput));
    })
  );
  router.post(
    '/login',
    loginLimiter,
    validate({ body: loginBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      const { email, password } = req.body as LoginInput;
      res.json(await customerService.login(email, password));
    })
  );
  router.post(
    '/google',
    loginLimiter,
    validate({ body: googleBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      const { credential, intent } = req.body as { credential: string; intent: SignInIntent };
      res.json(await customerService.signInWithGoogle(credential, intent));
    })
  );
  router.post(
    '/facebook',
    loginLimiter,
    validate({ body: facebookBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      const { code, redirectUri, intent } = req.body as {
        code: string;
        redirectUri: string;
        intent: SignInIntent;
      };
      res.json(await customerService.signInWithFacebook(code, redirectUri, intent));
    })
  );
  router.post(
    '/facebook/complete',
    registerLimiter,
    validate({ body: facebookCompleteBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      const { pendingToken, email } = req.body as { pendingToken: string; email?: string };
      res.json(await customerService.completeFacebookSignup(pendingToken, email));
    })
  );
  // The code from a confirmation email: confirms the email and signs in.
  router.post(
    '/verify-code',
    tokenLimiter,
    validate({ body: emailCodeBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      const { email, code } = req.body as { email: string; code: string };
      res.json(await customerService.verifyEmailCode(email, code, req.ip));
    })
  );
  router.post(
    '/resend-code',
    emailLimiter,
    validate({ body: resendCodeBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      await customerService.resendEmailCode((req.body as { email: string }).email);
      // Same answer whether or not the account exists.
      res.json({ message: 'If that account is waiting for a code, a new one is on its way.' });
    })
  );
  // Confirmation links from before codes: still honoured while they last.
  router.post(
    '/verify-email',
    tokenLimiter,
    validate({ body: tokenBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await customerService.verifyEmail((req.body as { token: string }).token));
    })
  );
  router.post(
    '/cart-reminders/unsubscribe',
    tokenLimiter,
    validate({ body: tokenBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      await unsubscribeCartRemindersByToken((req.body as { token: string }).token);
      res.json({ message: "You won't get cart reminders any more" });
    })
  );
  // The List-Unsubscribe-Post target: the mail app POSTs here itself, with
  // the token in the address (its body is just "List-Unsubscribe=One-Click").
  router.post(
    '/cart-reminders/one-click',
    tokenLimiter,
    validate({ query: tokenBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      await unsubscribeCartRemindersByToken((req.query as { token: string }).token);
      res.json({ message: "You won't get cart reminders any more" });
    })
  );
  router.post(
    '/forgot-password',
    emailLimiter,
    validate({ body: forgotPasswordBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      await customerService.requestPasswordReset((req.body as { email: string }).email);
      // Same answer whether or not the account exists.
      res.json({ message: 'If an account exists for that email, a reset link is on its way.' });
    })
  );
  router.post(
    '/reset-password',
    tokenLimiter,
    validate({ body: resetPasswordBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      const { token, newPassword } = req.body as { token: string; newPassword: string };
      await customerService.resetPassword(token, newPassword);
      res.json({ message: 'Password updated. You can sign in now.' });
    })
  );

  // ── Signed in ──
  const signedIn = express.Router();
  signedIn.use(asyncHandler(authenticateCustomer));

  // Ends this device's session only; change the password to end them all.
  signedIn.post(
    '/logout',
    asyncHandler(async (req: Request, res: Response) => {
      await endSession(req.session!.token, req.session!.exp);
      res.json({ message: 'Signed out' });
    })
  );
  signedIn.get(
    '/me',
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await customerService.getMe(customerId(req)));
    })
  );
  signedIn.patch(
    '/me',
    validate({ body: updateProfileBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(
        await customerService.updateProfile(customerId(req), req.body as UpdateProfileInput)
      );
    })
  );
  signedIn.post(
    '/facebook/connect',
    loginLimiter,
    validate({ body: facebookBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      const { code, redirectUri } = req.body as { code: string; redirectUri: string };
      res.json(await customerService.connectFacebook(customerId(req), code, redirectUri));
    })
  );
  // Counted with sign-ins: it checks a password.
  signedIn.post(
    '/delete-account',
    loginLimiter,
    validate({ body: deleteMyAccountBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await deleteMyAccount(customerId(req), req.body as DeleteMyAccountInput));
    })
  );
  signedIn.post(
    '/change-password',
    loginLimiter,
    validate({ body: changePasswordBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(
        await customerService.changePassword(customerId(req), req.body as ChangePasswordInput)
      );
    })
  );

  signedIn.post(
    '/addresses',
    validate({ body: addressBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res
        .status(201)
        .json(await customerService.addAddress(customerId(req), req.body as AddressInput));
    })
  );
  signedIn.put(
    '/addresses/:addressId',
    validate({ params: addressIdParamsSchema, body: addressBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(
        await customerService.updateAddress(
          customerId(req),
          req.params.addressId as string,
          req.body as AddressInput
        )
      );
    })
  );
  signedIn.delete(
    '/addresses/:addressId',
    validate({ params: addressIdParamsSchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(
        await customerService.deleteAddress(customerId(req), req.params.addressId as string)
      );
    })
  );

  signedIn.get(
    '/cart',
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await cartService.getCart(customerId(req)));
    })
  );
  signedIn.put(
    '/cart',
    validate({ body: cartBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await cartService.replaceCart(customerId(req), req.body as CartInput));
    })
  );

  signedIn.get(
    '/wishlist',
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await wishlistService.getWishlist(customerId(req)));
    })
  );
  signedIn.put(
    '/wishlist',
    validate({ body: wishlistBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await wishlistService.replaceWishlist(customerId(req), req.body as WishlistInput));
    })
  );

  signedIn.get(
    '/orders',
    validate({ query: listCustomerOrdersQuerySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      const { page, pageSize } = req.query as unknown as ListCustomerOrdersQuery;
      res.json(await orderService.listCustomerOrders(customerId(req), page, pageSize));
    })
  );
  signedIn.get(
    '/orders/:id',
    validate({ params: customerOrderParamsSchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await orderService.getCustomerOrder(customerId(req), req.params.id as string));
    })
  );
  // The welcome offer, if this customer's next order can have it.
  signedIn.get(
    '/welcome-offer',
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await getCustomerWelcomeOffer(customerId(req)));
    })
  );
  // The customer's own newsletter subscription (by their account email).
  signedIn.get(
    '/newsletter',
    asyncHandler(async (req: Request, res: Response) => {
      res.json({ subscribed: await newsletterService.isSubscribed(req.customer!.email) });
    })
  );
  signedIn.put(
    '/newsletter',
    validate({ body: z.object({ subscribed: z.boolean() }) }),
    asyncHandler(async (req: Request, res: Response) => {
      const { subscribed } = req.body as { subscribed: boolean };
      if (subscribed) {
        // Leaving always works; joining only while the newsletter is on.
        await newsletterService.assertNewsletterOpen();
        const me = await customerService.getMe(customerId(req));
        await newsletterService.subscribe({
          email: req.customer!.email,
          name: me.name,
          source: 'account',
          customerId: customerId(req),
        });
      } else {
        await newsletterService.unsubscribeByEmail(req.customer!.email);
      }
      res.json({ subscribed });
    })
  );
  signedIn.post(
    '/orders/:id/cancel',
    validate({ params: customerOrderParamsSchema, body: cancelMyOrderBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(
        await orderService.cancelMyOrder(
          customerId(req),
          req.params.id as string,
          req.body as CancelMyOrderInput
        )
      );
    })
  );
  signedIn.post(
    '/orders/:id/return',
    validate({ params: customerOrderParamsSchema, body: requestReturnBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(
        await orderService.requestReturn(
          customerId(req),
          req.params.id as string,
          req.body as RequestReturnInput
        )
      );
    })
  );
  signedIn.get(
    '/orders/:id/receipt',
    validate({ params: customerOrderParamsSchema }),
    asyncHandler(async (req: Request, res: Response) => {
      const { order, pdf } = await orderService.getCustomerReceiptPdf(
        customerId(req),
        req.params.id as string
      );
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="receipt-${order.orderNumber}.pdf"`
      );
      res.send(pdf);
    })
  );

  router.use(signedIn);
  return router;
};
