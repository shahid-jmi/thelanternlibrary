import { z } from 'zod';
import { objectId } from '../../common/validation/objectId.js';
import { TRANSLATION_LANGUAGES } from '../../common/constants/languages.js';
import {
  GATHERING_DESCRIPTION_MAX_LENGTH,
  GATHERING_MAX_CAPACITY,
  GATHERING_MAX_SEATS_PER_REGISTRATION,
  GATHERING_TITLE_MAX_LENGTH,
  GATHERING_VENUE_MAX_LENGTH,
  REGISTRATION_NAME_MAX_LENGTH,
  REGISTRATION_NOTE_MAX_LENGTH,
} from './gathering.constants.js';

export const gatheringIdParamsSchema = z.object({
  id: objectId('Invalid gathering id'),
});

export const registrationParamsSchema = z.object({
  id: objectId('Invalid gathering id'),
  registrationId: objectId('Invalid registration id'),
});

export const langQuerySchema = z.object({
  lang: z.enum(TRANSLATION_LANGUAGES, { message: 'Invalid translation language' }).default('en'),
});

// English required, Urdu optional, both length-capped.
const boundedLocalizedText = (label: string, max: number) =>
  z.object({
    en: z
      .string({ message: `English ${label} is required` })
      .trim()
      .min(1, `English ${label} is required`)
      .max(max, `English ${label} must be at most ${max} characters`),
    ur: z
      .string({ message: `Urdu ${label} must be a string` })
      .trim()
      .max(max, `Urdu ${label} must be at most ${max} characters`)
      .optional(),
  });

export const upsertGatheringBodySchema = z.object({
  title: boundedLocalizedText('title', GATHERING_TITLE_MAX_LENGTH),
  venue: boundedLocalizedText('venue', GATHERING_VENUE_MAX_LENGTH),
  description: boundedLocalizedText('description', GATHERING_DESCRIPTION_MAX_LENGTH).optional(),
  startsAt: z.coerce.date({ message: 'Date and time are required' }),
  capacity: z
    .number({ message: 'Capacity must be a number' })
    .int('Capacity must be a whole number')
    .min(1, 'Capacity must be at least 1')
    .max(GATHERING_MAX_CAPACITY, `Capacity must be at most ${GATHERING_MAX_CAPACITY}`)
    .nullable(),
  isLive: z.boolean({ message: 'isLive must be true or false' }),
});

export const setLiveBodySchema = z.object({
  isLive: z.boolean({ message: 'isLive must be true or false' }),
});

// 7–15 digits, optionally starting with +; spaces, dashes and brackets allowed.
const PHONE_PATTERN = /^\+?[\d\s\-()]{7,20}$/;

export const registerBodySchema = z.object({
  name: z
    .string({ message: 'Name is required' })
    .trim()
    .min(1, 'Name is required')
    .max(REGISTRATION_NAME_MAX_LENGTH, 'Name is too long'),
  phone: z
    .string({ message: 'Phone number is required' })
    .trim()
    .regex(PHONE_PATTERN, 'Enter a valid phone number')
    .refine((value) => {
      const digits = value.replace(/\D/g, '').length;
      return digits >= 7 && digits <= 15;
    }, 'Enter a valid phone number'),
  email: z
    .union([z.literal(''), z.string().trim().toLowerCase().email('Enter a valid email address')])
    .optional()
    .transform((value) => (value ? value : undefined)),
  seats: z
    .number({ message: 'Seats must be a number' })
    .int('Seats must be a whole number')
    .min(1, 'At least 1 seat')
    .max(
      GATHERING_MAX_SEATS_PER_REGISTRATION,
      `At most ${GATHERING_MAX_SEATS_PER_REGISTRATION} seats per registration`
    ),
  note: z
    .string()
    .trim()
    .max(REGISTRATION_NOTE_MAX_LENGTH, 'Note is too long')
    .optional()
    .transform((value) => (value ? value : undefined)),
});

export type LangQuery = z.infer<typeof langQuerySchema>;
export type UpsertGatheringInput = z.infer<typeof upsertGatheringBodySchema>;
export type RegisterInput = z.infer<typeof registerBodySchema>;
