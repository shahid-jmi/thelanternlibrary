export interface ErrorDetail {
  path: string;
  msg: string;
}

export default class AppError extends Error {
  readonly statusCode: number;
  readonly details: ErrorDetail[] | null;
  // A stable, machine-readable reason the frontend can act on (e.g.
  // PASSWORD_CHANGE_REQUIRED), sent beside the human message.
  readonly code: string | null;

  constructor(
    message: string,
    statusCode = 500,
    details: ErrorDetail[] | null = null,
    code: string | null = null
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.details = details;
    this.code = code;
    Error.captureStackTrace?.(this, this.constructor);
  }
}
