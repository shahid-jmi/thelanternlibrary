import AppError from '../errors/AppError.js';

// What a report or CSV export may cover. A Lambda response can't be bigger
// than 6 MB (base64 makes a file a third bigger on the way), and a request
// stops at 29 seconds, so an export that grew past these would fail with a
// bare error, or arrive cut off. Instead it is refused with a clear message
// that says what to do.
export const MAX_REPORT_DAYS = 366;
export const exportLimits = { rows: 20_000, bytes: 4 * 1024 * 1024 };

export class ExportTooLargeError extends AppError {
  constructor(message: string) {
    super(message, 413, null, 'EXPORT_TOO_LARGE');
  }
}

/** Refuses an export of more rows than fit; `shorter` says how to narrow it. */
export const assertRowsFit = (rows: number, what: string, shorter: string): void => {
  if (rows > exportLimits.rows) {
    throw new ExportTooLargeError(
      `That is ${rows.toLocaleString('en-IN')} ${what}, more than one file can hold ` +
        `(${exportLimits.rows.toLocaleString('en-IN')}). ${shorter}`
    );
  }
};

/** Refuses a finished file that is too big to send whole. */
export const assertBytesFit = (body: string, shorter: string): string => {
  if (Buffer.byteLength(body) > exportLimits.bytes) {
    throw new ExportTooLargeError(`The file is too big to download in one go. ${shorter}`);
  }
  return body;
};
