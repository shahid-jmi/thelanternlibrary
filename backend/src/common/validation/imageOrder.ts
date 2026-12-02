import { z } from 'zod';
import { MAX_ITEM_IMAGES } from '../models/itemImage.js';

/**
 * Final image order from the admin form, as tokens: "existing:<image id>"
 * keeps a current image, "new:<n>" is the n-th file in "images". Leaving it
 * out keeps current images and appends any new files.
 */
export const imageOrderField = z
  .array(
    z.string().regex(/^(existing:([a-fA-F\d]{24}|legacy)|new:\d)$/, 'Invalid image reference'),
    { message: 'imageOrder must be a list' }
  )
  .max(MAX_ITEM_IMAGES, `At most ${MAX_ITEM_IMAGES} images`)
  .optional();
