import { z } from 'zod';

export const MIN_PASSWORD_LENGTH = 8;
// Applies when a password is set (sign-up, reset, change, new admin), never at
// sign-in, so an account with a longer password from before still gets in.
export const MAX_PASSWORD_LENGTH = 128;

export const passwordSchema = z
  .string({ message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` })
  .min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`)
  .max(MAX_PASSWORD_LENGTH, `Password must be at most ${MAX_PASSWORD_LENGTH} characters`);
