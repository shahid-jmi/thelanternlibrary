import AppError from './AppError.js';

export default class ForbiddenError extends AppError {
  constructor(message = 'Forbidden', code: string | null = null) {
    super(message, 403, null, code);
  }
}
