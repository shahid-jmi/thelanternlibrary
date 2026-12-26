import type { Request } from 'express';
import multer from 'multer';
import AppError from '../errors/AppError.js';
import ValidationError from '../errors/ValidationError.js';

// One whole multipart request (all photos plus the form fields). Lambda takes
// at most 6 MB per request and binary bodies arrive base64-encoded (+33%), so
// 4 MB is the most that reliably fits. The admin frontend checks the same
// total before sending (frontend/src/app/lib/uploadLimit.ts).
export const MAX_UPLOAD_TOTAL_BYTES = 4 * 1024 * 1024;

// Shown as-is in the admin; keep identical to the frontend's copy.
export const UPLOAD_TOO_LARGE_MESSAGE =
  'These photos are over 4 MB together. Save with fewer photos first, then edit the item to add the rest.';

/** Refuses an upload whose declared size is over the total, before reading it. */
export const checkUploadTotal = (req: Request): AppError | null => {
  const length = Number(req.headers['content-length']);
  if (Number.isFinite(length) && length > MAX_UPLOAD_TOTAL_BYTES) {
    return new AppError(UPLOAD_TOO_LARGE_MESSAGE, 413);
  }
  return null;
};

// Text fields beside the photos. The largest form (a product) sends under 20
// fields; a long two-language description is well under 100 KB. Without these
// a chunked request (no Content-Length, so checkUploadTotal can't see it)
// could send thousands of fields or a 1 MB value each, multer's defaults.
export const MAX_FORM_FIELDS = 40;
export const MAX_FORM_FIELD_BYTES = 100 * 1024;

export const formFieldLimits = (maxFiles: number) => ({
  fields: MAX_FORM_FIELDS,
  fieldSize: MAX_FORM_FIELD_BYTES,
  fieldNameSize: 100,
  parts: MAX_FORM_FIELDS + maxFiles,
});

/** multer's own errors for too many or too large text fields, as a 400. */
export const formFieldError = (err: unknown): ValidationError | null => {
  if (!(err instanceof multer.MulterError)) return null;
  if (err.code === 'LIMIT_FIELD_COUNT' || err.code === 'LIMIT_PART_COUNT') {
    return new ValidationError('The form sent too many fields');
  }
  if (err.code === 'LIMIT_FIELD_VALUE' || err.code === 'LIMIT_FIELD_KEY') {
    return new ValidationError(`${err.field ?? 'A field'} is too long`);
  }
  return null;
};
