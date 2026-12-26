import { z } from 'zod';

/**
 * A web address a browser may safely open: parsed by the WHATWG URL parser
 * (the one browsers use), http or https only, with a host. Anything else,
 * javascript:, data:, vbscript:, mailto:, relative paths, would either run
 * script on our site when clicked or not be a web page at all. Zod's .url()
 * accepts javascript: addresses, so it isn't enough on its own.
 */
export const isHttpUrl = (value: unknown): value is string => {
  if (typeof value !== 'string' || value.trim() !== value || value === '') return false;
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname !== '';
  } catch {
    return false;
  }
};

/** The address if it is safe to link to, otherwise null. */
export const httpUrlOrNull = (value: unknown): string | null => (isHttpUrl(value) ? value : null);

export const HTTP_URL_MAX_LENGTH = 2000;

/** A form field for a link: trimmed, at most 2000 characters, http(s) only. */
export const httpUrlField = (label: string) =>
  z
    .string()
    .trim()
    .max(HTTP_URL_MAX_LENGTH, `${label} is too long`)
    .refine(isHttpUrl, `${label} must be a web address starting with http:// or https://`);
