import { z } from 'zod';

// A public item address: its ObjectId (old links) or its slug.
export const idOrSlug = (message: string) =>
  z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{1,100}$/, message);
