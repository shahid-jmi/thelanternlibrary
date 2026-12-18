import type { Request } from 'express';
import AppError from '../errors/AppError.js';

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
