// Where the tests point, and the guard that keeps them off production.

const raw = (__ENV.BASE_URL || '')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api(\/v1)?$/, '');

if (!raw) {
  throw new Error(
    'Set BASE_URL to the dev API, e.g. BASE_URL=https://<id>.execute-api.ap-southeast-2.amazonaws.com'
  );
}

const host = raw
  .replace(/^https?:\/\//, '')
  .split('/')[0]
  .split(':')[0]
  .toLowerCase();

// Production is the client's Mumbai stack and the live domain. There is no
// override on purpose: a stress test there costs the client money and slows
// real shoppers.
const PROD_PATTERNS = [
  /ap-south-1/, // Mumbai: the prod Lambda region
  /^(www\.|api\.)?thelanternlibraryy\.com$/,
];

if (PROD_PATTERNS.some((pattern) => pattern.test(host))) {
  throw new Error(`Refusing to load-test ${host}: that is production. Point BASE_URL at dev.`);
}

export const BASE_URL = raw;
export const API = `${raw}/api/v1`;

export const JSON_HEADERS = { 'Content-Type': 'application/json' };

// Optional: a test customer on dev for the signed-in cart flow. Leave unset to
// test guests only.
export const CUSTOMER_EMAIL = __ENV.CUSTOMER_EMAIL || '';
export const CUSTOMER_PASSWORD = __ENV.CUSTOMER_PASSWORD || '';
