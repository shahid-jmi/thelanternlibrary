import AppError, { type ErrorDetail } from './AppError.js';

export default class ValidationError extends AppError {
  constructor(message = 'Validation failed', details: ErrorDetail[] = []) {
    super(message, 400, details);
  }
}

/** A validation error about one field: `throw fieldError('email', 'Enter an email')`. */
export const fieldError = (path: string, msg: string): ValidationError =>
  new ValidationError('Validation failed', [{ path, msg }]);
