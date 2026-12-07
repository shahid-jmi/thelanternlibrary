// Personalization: kept in step with backend/src/common/constants/personalization.ts.
export const DEFAULT_PERSONALIZATION_MAX_LENGTH = 500;
export const MIN_PERSONALIZATION_MAX_LENGTH = 10;
export const MAX_PERSONALIZATION_MAX_LENGTH = 5000;
export const PERSONALIZATION_LABEL_MAX = 80;

/** Characters as a person counts them (an emoji or an Urdu letter is one), same as the server. */
export function messageLength(message: string): number {
  return [...message.trim()].length;
}

/** An i18n key when the admin's character limit is not usable. Blank is allowed (= default). */
export function validateMaxLength(value: string): string | undefined {
  if (!value.trim()) return undefined;
  const number = Number(value);
  if (
    !Number.isInteger(number) ||
    number < MIN_PERSONALIZATION_MAX_LENGTH ||
    number > MAX_PERSONALIZATION_MAX_LENGTH
  ) {
    return 'admin.personalization.maxLengthInvalid';
  }
  return undefined;
}

/** A fresh id for a personalized cart line (each message gets its own line). */
export function newLineId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `l${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}
