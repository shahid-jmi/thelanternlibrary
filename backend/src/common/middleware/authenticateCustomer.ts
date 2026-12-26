import type { NextFunction, Request, Response } from 'express';
import UnauthorizedError from '../errors/UnauthorizedError.js';
import Customer, { type CustomerLean } from '../../modules/customers/customer.model.js';
import {
  shouldRenewCustomerToken,
  signCustomerToken,
  verifyCustomerToken,
  type VerifiedCustomerToken,
} from '../../modules/customers/customer.tokens.js';
import { isSessionEnded } from '../sessions/sessions.js';

// A fresh 7-day token, sent back when the one used is over a day old. The
// frontend stores it in place of the old one (api/client.ts), so a customer
// who keeps using the site stays signed in. CORS exposes it (config/cors.ts).
export const SESSION_TOKEN_HEADER = 'X-Session-Token';

const bearerToken = (req: Request): string | null => {
  const header = req.header('Authorization');
  return header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : null;
};

interface ResolvedSession {
  customer: CustomerLean;
  payload: VerifiedCustomerToken;
}

const resolveCustomer = async (token: string): Promise<ResolvedSession | null> => {
  try {
    const payload = verifyCustomerToken(token);
    const [customer, ended] = await Promise.all([
      Customer.findById(payload.sub).lean<CustomerLean>().exec(),
      isSessionEnded(token),
    ]);
    if (ended) return null;
    if (!customer || !customer.isActive || customer.tokenVersion !== payload.tv) return null;
    // Sessions from before codes, on accounts whose email was never
    // confirmed: signed out, to confirm with a code at the next sign-in.
    if (!customer.emailVerifiedAt) return null;
    return { customer, payload };
  } catch {
    return null;
  }
};

const signIn = (req: Request, res: Response, token: string, session: ResolvedSession): void => {
  const { customer, payload } = session;
  req.customer = { id: customer._id.toString(), email: customer.email };
  req.session = { token, exp: payload.exp };
  if (shouldRenewCustomerToken(payload)) {
    res.setHeader(
      SESSION_TOKEN_HEADER,
      signCustomerToken({ sub: customer._id.toString(), tv: customer.tokenVersion })
    );
  }
};

export const authenticateCustomer = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const token = bearerToken(req);
  if (!token) {
    next(new UnauthorizedError('Please sign in'));
    return;
  }
  const session = await resolveCustomer(token);
  if (!session) {
    next(new UnauthorizedError('Your session has expired. Please sign in again.'));
    return;
  }
  signIn(req, res, token, session);
  next();
};

// Attaches the customer when a valid token is sent, but lets guests through
// (e.g. placing an order without an account).
export const optionalCustomer = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const token = bearerToken(req);
  if (token) {
    const session = await resolveCustomer(token);
    if (session) signIn(req, res, token, session);
  }
  next();
};
