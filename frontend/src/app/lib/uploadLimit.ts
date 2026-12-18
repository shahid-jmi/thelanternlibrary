// Mirrors backend/src/common/middleware/uploadLimits.ts: one save (all photos
// plus the form fields) may be at most 4 MB, because the API on AWS Lambda
// can't take more. Checked here first so the admin sees why before uploading.
export const MAX_UPLOAD_TOTAL_BYTES = 4 * 1024 * 1024;

// Keep identical to the backend's copy.
export const UPLOAD_TOO_LARGE_MESSAGE =
  'These photos are over 4 MB together. Save with fewer photos first, then edit the item to add the rest.';

// Multipart boundary and part headers, per field: generous, so the estimate
// is never below what the browser actually sends.
const PART_OVERHEAD_BYTES = 256;

/** Roughly the size of the request body the browser will send for `formData`. */
export function estimateFormDataBytes(formData: FormData): number {
  let total = 0;
  formData.forEach((value) => {
    total += PART_OVERHEAD_BYTES;
    total += typeof value === 'string' ? new TextEncoder().encode(value).length : value.size;
  });
  return total;
}

export function isUploadTooLarge(formData: FormData): boolean {
  return estimateFormDataBytes(formData) > MAX_UPLOAD_TOTAL_BYTES;
}
