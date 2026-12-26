import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import ValidationError from '../errors/ValidationError.js';
import { checkUploadTotal, formFieldError, formFieldLimits } from './uploadLimits.js';
import { MAX_ITEM_IMAGES } from '../models/itemImage.js';

// Same per-file limit as uploadCoverImage; the admin form shrinks photos in
// the browser to fit (see frontend prepareImageUpload.ts).
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_ITEM_IMAGES,
    ...formFieldLimits(MAX_ITEM_IMAGES),
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(new ValidationError('Only JPG, PNG, or WEBP images are allowed'));
      return;
    }
    cb(null, true);
  },
}).array('images', MAX_ITEM_IMAGES);

/** Accepts up to MAX_ITEM_IMAGES photos in the multipart field "images". */
const uploadItemImages = (req: Request, res: Response, next: NextFunction): void => {
  const tooLarge = checkUploadTotal(req);
  if (tooLarge) {
    // Read and discard the body so the client gets the 413, not a reset connection.
    req.resume();
    next(tooLarge);
    return;
  }
  upload(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }
    const fieldError = formFieldError(err);
    if (fieldError) {
      next(fieldError);
      return;
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(new ValidationError('Each image must be 2MB or smaller'));
        return;
      }
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        next(new ValidationError(`At most ${MAX_ITEM_IMAGES} images`));
        return;
      }
    }
    next(err);
  });
};

export default uploadItemImages;
