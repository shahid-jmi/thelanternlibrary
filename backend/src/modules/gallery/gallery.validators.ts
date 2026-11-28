import { z } from 'zod';
import { objectId } from '../../common/validation/objectId.js';
import { localizedText } from '../../common/validation/localizedText.js';
import { TRANSLATION_LANGUAGES } from '../../common/constants/languages.js';
import { GALLERY_MAX_YEAR, GALLERY_MIN_YEAR } from './gallery.constants.js';

export const galleryPhotoIdParamsSchema = z.object({
  id: objectId('Invalid photo id'),
});

export const listPublicGalleryQuerySchema = z.object({
  lang: z.enum(TRANSLATION_LANGUAGES, { message: 'Invalid translation language' }).default('en'),
});

// Multipart fields arrive as strings: an empty eventYear means "no year".
const eventYear = z.preprocess(
  (value) => (value === '' || value === undefined || value === null ? undefined : Number(value)),
  z
    .number({ message: 'Event year must be a number' })
    .int('Event year must be a whole number')
    .min(GALLERY_MIN_YEAR, `Event year must be ${GALLERY_MIN_YEAR} or later`)
    .max(GALLERY_MAX_YEAR, `Event year must be ${GALLERY_MAX_YEAR} or earlier`)
    .optional()
);

export const upsertGalleryPhotoBodySchema = z.object({
  caption: localizedText('caption'),
  eventYear,
});

export type ListPublicGalleryQuery = z.infer<typeof listPublicGalleryQuerySchema>;
export type UpsertGalleryPhotoInput = z.infer<typeof upsertGalleryPhotoBodySchema>;
