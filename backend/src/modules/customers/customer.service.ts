import { Types } from 'mongoose';
import AppError from '../../common/errors/AppError.js';
import ConflictError from '../../common/errors/ConflictError.js';
import NotFoundError from '../../common/errors/NotFoundError.js';
import UnauthorizedError from '../../common/errors/UnauthorizedError.js';
import { fieldError } from '../../common/errors/ValidationError.js';
import { runInBackground } from '../../common/utils/backgroundTasks.js';
import {
  hashPassword,
  upgradeHashIfNeeded,
  verifyPassword,
} from '../../common/utils/passwordHash.js';
import { dispatchPasswordReset } from '../jobs/jobs.dispatch.js';
import Order from '../orders/order.model.js';
import Customer, {
  MAX_ADDRESSES,
  type CustomerAddress,
  type CustomerDocument,
  type CustomerLean,
} from './customer.model.js';
import {
  createOneTimeToken,
  hashOneTimeToken,
  signCustomerToken,
  signFacebookSignupToken,
  verifyFacebookSignupToken,
} from './customer.tokens.js';
import { exchangeFacebookCode } from './facebook.client.js';
import env from '../../config/env.js';
import {
  sendCustomerPasswordResetEmail,
  sendSignInCodeEmail,
  sendVerificationCodeEmail,
} from './customer.emails.js';
import {
  checkCode,
  hasRecentCode,
  issueCode,
} from '../../common/oneTimeCodes/oneTimeCode.service.js';
import { loginFailures, resetEmails } from './customer.accountLimits.js';
import { verifyGoogleIdToken } from './google.verifier.js';
import type {
  AddressInput,
  ChangePasswordInput,
  RegisterInput,
  SignInIntent,
  UpdateProfileInput,
} from './customer.validators.js';

const RESET_TTL_MS = 30 * 60 * 1000;

export interface CustomerAddressDto {
  _id: Types.ObjectId;
  label: string;
  name: string;
  phone: string;
  altPhone: string;
  addressLine: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  // ISO code; 'IN' for addresses saved before this existed.
  country: string;
  isDefault: boolean;
}

export interface CustomerDto {
  _id: Types.ObjectId;
  email: string;
  name: string;
  // False for Google-only accounts that never set a password.
  hasPassword: boolean;
  googleLinked: boolean;
  facebookLinked: boolean;
  phone: string;
  emailVerified: boolean;
  // Whether "you left something in your cart" emails are on.
  cartReminders: boolean;
  addresses: CustomerAddressDto[];
  createdAt: Date;
}

export interface SessionDto {
  token: string;
  customer: CustomerDto;
}

/**
 * The account exists but its email isn't confirmed yet: a code has gone to
 * it (or one sent in the last minute still works), and the customer types it
 * in to be signed in. No session until then.
 */
export interface EmailCodeRequired {
  status: 'verify_email';
  email: string;
}

const toAddressDto = (address: CustomerAddress): CustomerAddressDto => ({
  _id: address._id,
  label: address.label ?? '',
  name: address.name,
  phone: address.phone,
  altPhone: address.altPhone ?? '',
  addressLine: address.addressLine,
  locality: address.locality,
  city: address.city,
  state: address.state,
  pincode: address.pincode,
  country: address.country ?? 'IN',
  isDefault: address.isDefault,
});

export const toCustomerDto = (customer: CustomerLean | CustomerDocument): CustomerDto => ({
  _id: customer._id,
  email: customer.email,
  name: customer.name,
  phone: customer.phone ?? '',
  hasPassword: Boolean(customer.passwordHash),
  googleLinked: Boolean(customer.googleId),
  facebookLinked: Boolean(customer.facebookId),
  emailVerified: Boolean(customer.emailVerifiedAt),
  cartReminders: !customer.cartRemindersOptOut,
  addresses: (customer.addresses ?? []).map((address) => toAddressDto(address as CustomerAddress)),
  createdAt: (customer as CustomerLean).createdAt,
});

const sessionFor = (customer: CustomerDocument): SessionDto => ({
  token: signCustomerToken({ sub: customer._id.toString(), tv: customer.tokenVersion }),
  customer: toCustomerDto(customer),
});

const background = (task: Promise<void>, context: string): void => runInBackground(task, context);

const loadCustomer = async (id: string): Promise<CustomerDocument> => {
  const customer = await Customer.findById(id).exec();
  if (!customer || !customer.isActive) throw new UnauthorizedError('Please sign in again');
  return customer;
};

// Once a customer has proven they own an email (the emailed code, a
// password-reset link, or Google), orders they placed with it as a guest can
// safely show up in their account.
const linkGuestOrders = async (customerId: Types.ObjectId, email: string): Promise<void> => {
  await Order.updateMany(
    { customer: null, customerEmail: email },
    { $set: { customer: customerId } }
  ).exec();
};

// ── Sign up / sign in ───────────────────────────────────────────────────────

// Sends a code to confirm the account's email. Inside the minute after the
// last one (or past five an hour) nothing new goes out: the earlier code
// still works, and the page offers to resend once the minute is up.
const sendEmailCode = async (email: string): Promise<void> => {
  const issued = await issueCode({ purpose: 'verify-email', channel: 'email', destination: email });
  if ('code' in issued) {
    background(sendVerificationCodeEmail(email, issued.code), 'Failed to send confirmation code');
  }
};

const codeRequired = async (customer: CustomerDocument): Promise<EmailCodeRequired> => {
  await sendEmailCode(customer.email);
  return { status: 'verify_email', email: customer.email };
};

/**
 * Creates an account that can't be used until its email is confirmed with a
 * code. An earlier sign-up that never confirmed the email is taken over: no
 * one proved it was theirs, and the real owner mustn't be locked out of it.
 */
export const register = async (input: RegisterInput): Promise<EmailCodeRequired> => {
  const existing = await Customer.findOne({ email: input.email }).exec();
  if (existing?.emailVerifiedAt) {
    throw new ConflictError('An account with this email already exists. Try signing in.');
  }
  if (existing) {
    existing.name = input.name;
    existing.phone = input.phone;
    existing.passwordHash = await hashPassword(input.password);
    // Whoever started that sign-up (with Facebook, say) loses their way in.
    existing.facebookId = null;
    existing.tokenVersion += 1;
    await existing.save();
    return codeRequired(existing);
  }

  let customer: CustomerDocument;
  try {
    customer = await Customer.create({
      email: input.email,
      name: input.name,
      phone: input.phone,
      passwordHash: await hashPassword(input.password),
    });
  } catch (error) {
    // Two sign-ups with the same email at the same moment.
    if ((error as { code?: number }).code === 11000) {
      throw new ConflictError('An account with this email already exists. Try signing in.');
    }
    throw error;
  }
  return codeRequired(customer);
};

/**
 * The code from the email, typed in: confirms the email and signs in. Used
 * after signing up, and when an account that never confirmed signs in.
 */
export const verifyEmailCode = async (
  email: string,
  code: string,
  client?: string
): Promise<SessionDto> => {
  // A sign-up or unconfirmed account's code, or else a sign-in check's code
  // (an account with many failed sign-ins; see login below).
  let result = await checkCode({ purpose: 'verify-email', destination: email, code, client });
  if (result === 'expired')
    result = await checkCode({ purpose: 'sign-in', destination: email, code });
  if (result === 'wrong') {
    throw new AppError("That code isn't right. Check the email and try again.", 400);
  }
  if (result === 'too_many') {
    throw new AppError('Too many tries with that code. Ask for a new one.', 400);
  }
  if (result === 'expired') {
    throw new AppError('This code has expired or was already used. Ask for a new one.', 400);
  }
  const customer = await Customer.findOne({ email }).exec();
  if (!customer || !customer.isActive) {
    throw new AppError('This code has expired or was already used. Ask for a new one.', 400);
  }
  customer.emailVerifiedAt ??= new Date();
  customer.emailVerificationTokenHash = null;
  customer.emailVerificationExpiresAt = null;
  customer.lastLoginAt = new Date();
  await customer.save();
  await linkGuestOrders(customer._id, customer.email);
  // Password and inbox both proved: the failed-sign-in count starts over.
  await loginFailures.clear(customer.email);
  return sessionFor(customer);
};

/** "Send a new code". The same quiet answer whether or not there's an account. */
export const resendEmailCode = async (email: string): Promise<void> => {
  const customer = await Customer.findOne({ email }).exec();
  if (!customer || !customer.isActive) return;
  if (!customer.emailVerifiedAt) {
    await sendEmailCode(customer.email);
    return;
  }
  // A sign-in check's code is resent only if the right password already
  // started one this hour; the email alone never sends one.
  if (await hasRecentCode('sign-in', customer.email)) await sendSignInCode(customer.email);
};

const socialOnlyMessage = (customer: CustomerDocument): string => {
  const providers = [customer.googleId && 'Google', customer.facebookId && 'Facebook'].filter(
    Boolean
  ) as string[];
  if (providers.length === 0) {
    return 'This account has no password yet. Use "Forgot password" to set one.';
  }
  const names = providers.join(' or ');
  const buttons = providers.map((name) => `"Continue with ${name}"`).join(' or ');
  return `This account signs in with ${names}. Use ${buttons}, or reset your password to add one.`;
};

// A sign-in upgrading an old hash. Written only while the stored hash is still
// the one just checked, so a password change made meanwhile isn't undone; and
// nothing else moves (tokenVersion, reset tokens): it's the same password.
const replacePasswordHash = async (
  id: Types.ObjectId,
  verifiedHash: string,
  newHash: string
): Promise<boolean> => {
  const result = await Customer.updateOne(
    { _id: id, passwordHash: verifiedHash },
    { $set: { passwordHash: newHash } }
  ).exec();
  return result.modifiedCount === 1;
};

const sendSignInCode = async (email: string): Promise<void> => {
  const issued = await issueCode({ purpose: 'sign-in', channel: 'email', destination: email });
  if ('code' in issued) {
    background(sendSignInCodeEmail(email, issued.code), 'Failed to send sign-in code');
  }
};

/**
 * Past LOGIN_STEP_UP_AFTER failed sign-ins in an hour (from any number of
 * connections), the account answers every sign-in with "code required",
 * whether the password was right or wrong, and whether or not the account
 * exists, so guessing learns nothing. Only the right password sends the code,
 * so the real owner gets in and nobody else does. Nothing is ever locked.
 */
const signInCheck = async (
  email: string,
  password: string,
  customer: CustomerDocument | null
): Promise<EmailCodeRequired> => {
  const rightPassword =
    Boolean(customer?.isActive && customer.passwordHash) &&
    (await verifyPassword(password, customer!.passwordHash));
  if (!rightPassword) {
    await loginFailures.record(email);
  } else if (!customer!.emailVerifiedAt) {
    await sendEmailCode(customer!.email);
  } else {
    await sendSignInCode(customer!.email);
  }
  return { status: 'verify_email', email: customer?.email ?? email };
};

export const login = async (
  email: string,
  password: string
): Promise<SessionDto | EmailCodeRequired> => {
  const customer = await Customer.findOne({ email }).exec();
  if (await loginFailures.overLimit(email)) return signInCheck(email, password, customer);
  // No password yet: the account was made with Google and/or Facebook. Name
  // the way(s) it actually signs in, and point to adding a password.
  if (customer?.isActive && !customer.passwordHash) {
    throw new UnauthorizedError(socialOnlyMessage(customer));
  }
  // Same message either way, so the form doesn't reveal which emails exist.
  if (!customer || !customer.isActive || !(await verifyPassword(password, customer.passwordHash))) {
    await loginFailures.record(email);
    throw new UnauthorizedError('Incorrect email or password');
  }
  // The right password, but the email was never confirmed: a code first.
  if (!customer.emailVerifiedAt) return codeRequired(customer);
  await upgradeHashIfNeeded(
    password,
    customer.passwordHash as string,
    (newHash) => replacePasswordHash(customer._id, customer.passwordHash as string, newHash),
    { customerId: customer._id.toString() }
  );
  customer.lastLoginAt = new Date();
  await customer.save();
  return sessionFor(customer);
};

export const getMe = async (customerId: string): Promise<CustomerDto> =>
  toCustomerDto(await loadCustomer(customerId));

// ── Email verification ──────────────────────────────────────────────────────

export const verifyEmail = async (rawToken: string): Promise<CustomerDto> => {
  const customer = await Customer.findOneAndUpdate(
    {
      emailVerificationTokenHash: hashOneTimeToken(rawToken),
      emailVerificationExpiresAt: { $gt: new Date() },
    },
    {
      $set: {
        emailVerifiedAt: new Date(),
        emailVerificationTokenHash: null,
        emailVerificationExpiresAt: null,
      },
    },
    { new: true }
  ).exec();

  if (!customer) throw new UnauthorizedError('This link is invalid or has expired');

  await linkGuestOrders(customer._id, customer.email);

  return toCustomerDto(customer);
};

// ── Passwords ───────────────────────────────────────────────────────────────

export const issuePasswordReset = async (email: string): Promise<void> => {
  const customer = await Customer.findOne({ email }).exec();
  if (!customer || !customer.isActive) return;
  // At most five reset emails an hour per account, however many connections
  // ask: the form's answer is the same either way.
  if (!(await resetEmails.allow(customer.email))) return;
  const { raw, hash } = createOneTimeToken();
  customer.passwordResetTokenHash = hash;
  customer.passwordResetExpiresAt = new Date(Date.now() + RESET_TTL_MS);
  await customer.save();
  await sendCustomerPasswordResetEmail(customer.email, raw);
};

// The account is looked up off the request path (the jobs function on
// Lambda, the background elsewhere), so response timing doesn't reveal who
// has an account.
export const requestPasswordReset = (email: string): Promise<void> =>
  dispatchPasswordReset('customer', email, issuePasswordReset);

export const resetPassword = async (rawToken: string, newPassword: string): Promise<void> => {
  const passwordHash = await hashPassword(newPassword);
  const customer = await Customer.findOneAndUpdate(
    {
      passwordResetTokenHash: hashOneTimeToken(rawToken),
      passwordResetExpiresAt: { $gt: new Date() },
    },
    {
      $set: { passwordHash, passwordResetTokenHash: null, passwordResetExpiresAt: null },
      $inc: { tokenVersion: 1 },
    },
    { new: true }
  ).exec();
  if (!customer) throw new UnauthorizedError('This reset link is invalid or has expired');
  // The link came to the inbox, so this also confirms the email. If it was
  // never confirmed, whoever set up the account (with Facebook, say) may not
  // be its owner: their Facebook link goes.
  if (!customer.emailVerifiedAt) {
    await Customer.updateOne(
      { _id: customer._id },
      { $set: { emailVerifiedAt: new Date(), facebookId: null } }
    ).exec();
    await linkGuestOrders(customer._id, customer.email);
  }
};

export const changePassword = async (
  customerId: string,
  input: ChangePasswordInput
): Promise<SessionDto> => {
  const customer = await loadCustomer(customerId);
  // A Google-only account has no current password and is setting its first.
  if (
    customer.passwordHash &&
    !(await verifyPassword(input.currentPassword ?? '', customer.passwordHash))
  ) {
    throw new AppError('Current password is incorrect', 400);
  }
  customer.passwordHash = await hashPassword(input.newPassword);
  customer.passwordResetTokenHash = null;
  customer.passwordResetExpiresAt = null;
  // Sign out every other device, keep this one signed in with a fresh token.
  customer.tokenVersion += 1;
  await customer.save();
  return sessionFor(customer);
};

// ── Profile and addresses ───────────────────────────────────────────────────

export const updateProfile = async (
  customerId: string,
  input: UpdateProfileInput
): Promise<CustomerDto> => {
  const customer = await loadCustomer(customerId);
  customer.name = input.name;
  customer.phone = input.phone;
  if (input.cartReminders !== undefined) customer.cartRemindersOptOut = !input.cartReminders;
  await customer.save();
  return toCustomerDto(customer);
};

const makeDefault = (customer: CustomerDocument, addressId: Types.ObjectId): void => {
  for (const address of customer.addresses) {
    address.isDefault = address._id.equals(addressId);
  }
};

const findAddress = (customer: CustomerDocument, addressId: string): CustomerAddress => {
  const address = customer.addresses.find((item) => item._id.equals(addressId));
  if (!address) throw new NotFoundError('Address not found');
  return address;
};

export const addAddress = async (customerId: string, input: AddressInput): Promise<CustomerDto> => {
  const customer = await loadCustomer(customerId);
  if (customer.addresses.length >= MAX_ADDRESSES) {
    throw fieldError('addresses', `You can save up to ${MAX_ADDRESSES} addresses`);
  }
  const _id = new Types.ObjectId();
  customer.addresses.push({ ...input, _id, isDefault: false });
  // The first address is always the default.
  if (input.isDefault || customer.addresses.length === 1) makeDefault(customer, _id);
  await customer.save();
  return toCustomerDto(customer);
};

export const updateAddress = async (
  customerId: string,
  addressId: string,
  input: AddressInput
): Promise<CustomerDto> => {
  const customer = await loadCustomer(customerId);
  const address = findAddress(customer, addressId);
  const { isDefault, ...fields } = input;
  Object.assign(address, fields);
  if (isDefault) makeDefault(customer, address._id);
  await customer.save();
  return toCustomerDto(customer);
};

export const deleteAddress = async (
  customerId: string,
  addressId: string
): Promise<CustomerDto> => {
  const customer = await loadCustomer(customerId);
  const address = findAddress(customer, addressId);
  customer.addresses = customer.addresses.filter((item) => !item._id.equals(address._id));
  const next = customer.addresses[0];
  if (address.isDefault && next) makeDefault(customer, next._id);
  await customer.save();
  return toCustomerDto(customer);
};

// ── Google ──────────────────────────────────────────────────────────────────

// "no_account": pressed on the sign-in page with no account yet. Nothing is
// created; the page asks the customer to confirm, then calls again with
// intent "signup" (and, for Google, the same credential).
export type SocialSignInResult =
  | ({ status: 'signed_in'; isNewAccount: boolean } & SessionDto)
  | EmailCodeRequired
  | { status: 'no_account'; email: string | null; name: string; pendingToken?: string }
  | { status: 'needs_email'; pendingToken: string; name: string };

/**
 * Signs in with a Google ID token. An existing account with the same email
 * is linked (Google has confirmed the address belongs to this person), so a
 * customer who first signed up with a password lands in the same account.
 */
export const signInWithGoogle = async (
  idToken: string,
  intent: SignInIntent = 'signup'
): Promise<SocialSignInResult> => {
  const profile = await verifyGoogleIdToken(idToken);
  if (!profile) throw new UnauthorizedError('Google sign-in failed. Please try again.');
  if (!profile.emailVerified) {
    throw new UnauthorizedError('Your Google email address is not verified.');
  }

  let customer =
    (await Customer.findOne({ googleId: profile.googleId }).exec()) ??
    (await Customer.findOne({ email: profile.email }).exec());
  let isNewAccount = false;

  if (customer && !customer.isActive) {
    throw new UnauthorizedError('This account has been disabled.');
  }

  if (!customer && intent === 'signin') {
    return { status: 'no_account', email: profile.email, name: profile.name };
  }

  if (!customer) {
    try {
      customer = await Customer.create({
        email: profile.email,
        name: profile.name,
        googleId: profile.googleId,
        passwordHash: null,
        emailVerifiedAt: new Date(),
      });
      isNewAccount = true;
    } catch (error) {
      // A second tab finished signing up first — use that account.
      if ((error as { code?: number }).code !== 11000) throw error;
      customer = await Customer.findOne({ email: profile.email }).exec();
      if (!customer) throw error;
    }
  } else {
    customer.googleId ??= profile.googleId;
    if (!customer.emailVerifiedAt) {
      // Nobody ever proved they own this email, so whoever created the
      // account may not be the real owner who just signed in with Google.
      // Drop that password and every existing session, so a look-alike
      // account can't keep a way in. The owner can set their own password.
      customer.passwordHash = null;
      customer.passwordResetTokenHash = null;
      customer.passwordResetExpiresAt = null;
      customer.tokenVersion += 1;
      customer.emailVerifiedAt = new Date();
      customer.emailVerificationTokenHash = null;
      customer.emailVerificationExpiresAt = null;
    }
  }

  customer.lastLoginAt = new Date();
  await customer.save();
  await linkGuestOrders(customer._id, customer.email);
  return { status: 'signed_in', isNewAccount, ...sessionFor(customer) };
};

// ── Facebook ────────────────────────────────────────────────────────────────

export const FACEBOOK_CALLBACK_PATH = '/account/facebook/callback';

type FacebookResult = SocialSignInResult;

// The redirect URI must match the one the browser used in Facebook's dialog.
// Only our own site's callback page is accepted, so a stolen code can't be
// redeemed for some other address.
const assertCallbackUrl = (redirectUri: string): void => {
  let url: URL;
  try {
    url = new URL(redirectUri);
  } catch {
    throw fieldError('redirectUri', 'Invalid redirect URI');
  }
  const allowedOrigins = new Set([...env.corsOrigins, new URL(env.frontendUrl).origin]);
  if (!allowedOrigins.has(url.origin) || url.pathname !== FACEBOOK_CALLBACK_PATH || url.search) {
    throw fieldError('redirectUri', 'Invalid redirect URI');
  }
};

const facebookProfileFor = async (code: string, redirectUri: string) => {
  assertCallbackUrl(redirectUri);
  const profile = await exchangeFacebookCode(code, redirectUri);
  if (!profile) throw new UnauthorizedError('Facebook sign-in failed. Please try again.');
  return profile;
};

const emailTaken = (email: string) =>
  new ConflictError(
    `An account with ${email} already exists. Sign in with your email or Google, then connect Facebook from your profile.`
  );

// Facebook doesn't promise the email is confirmed, so a Facebook account is
// never merged into an existing account by email, and a new account's email
// is confirmed with a code before it can be used.
const createFacebookCustomer = async (
  facebookId: string,
  name: string,
  email: string
): Promise<FacebookResult> => {
  if (await Customer.exists({ email })) throw emailTaken(email);
  let customer: CustomerDocument;
  try {
    customer = await Customer.create({
      email,
      name,
      facebookId,
      passwordHash: null,
      lastLoginAt: new Date(),
    });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw emailTaken(email);
    throw error;
  }
  return codeRequired(customer);
};

const signInExisting = async (customer: CustomerDocument): Promise<FacebookResult> => {
  if (!customer.isActive) throw new UnauthorizedError('This account has been disabled.');
  if (!customer.emailVerifiedAt) return codeRequired(customer);
  customer.lastLoginAt = new Date();
  await customer.save();
  return { status: 'signed_in', isNewAccount: false, ...sessionFor(customer) };
};

export const signInWithFacebook = async (
  code: string,
  redirectUri: string,
  intent: SignInIntent = 'signup'
): Promise<FacebookResult> => {
  const profile = await facebookProfileFor(code, redirectUri);

  const existing = await Customer.findOne({ facebookId: profile.facebookId }).exec();
  if (existing) return signInExisting(existing);

  if (profile.email && (await Customer.exists({ email: profile.email }))) {
    throw emailTaken(profile.email);
  }

  // Facebook's one-time code can't be reused, so the confirmed details are
  // carried to the next step in a short-lived signed token.
  const pendingToken = signFacebookSignupToken({
    fid: profile.facebookId,
    name: profile.name,
    email: profile.email,
  });

  if (intent === 'signin') {
    return { status: 'no_account', email: profile.email, name: profile.name, pendingToken };
  }
  if (profile.email) return createFacebookCustomer(profile.facebookId, profile.name, profile.email);
  return { status: 'needs_email', pendingToken, name: profile.name };
};

// Second step: the customer confirmed they want an account, and typed an
// email if Facebook didn't share one.
export const completeFacebookSignup = async (
  pendingToken: string,
  typedEmail?: string
): Promise<FacebookResult> => {
  const pending = verifyFacebookSignupToken(pendingToken);
  if (!pending) {
    throw new UnauthorizedError('This sign-up took too long. Please continue with Facebook again.');
  }
  const existing = await Customer.findOne({ facebookId: pending.fid }).exec();
  if (existing) return signInExisting(existing);
  const email = pending.email ?? typedEmail;
  if (!email) {
    throw fieldError('email', 'A valid email is required');
  }
  return createFacebookCustomer(pending.fid, pending.name, email);
};

// A signed-in customer connects Facebook to their account, so next time
// "Continue with Facebook" lands in it.
export const connectFacebook = async (
  customerId: string,
  code: string,
  redirectUri: string
): Promise<CustomerDto> => {
  const customer = await loadCustomer(customerId);
  const profile = await facebookProfileFor(code, redirectUri);
  const owner = await Customer.findOne({ facebookId: profile.facebookId }).exec();
  if (owner && !owner._id.equals(customer._id)) {
    throw new ConflictError('This Facebook account is already connected to another account.');
  }
  customer.facebookId = profile.facebookId;
  await customer.save();
  return toCustomerDto(customer);
};
