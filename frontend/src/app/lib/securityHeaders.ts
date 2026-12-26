/**
 * Security headers for every page of the site. Two copies must agree:
 * functions/_middleware.ts sets these on every page it serves, and
 * public/_headers sets them on the static files it skips (scripts, images).
 * securityHeaders.test.ts checks the two match.
 *
 * Enforced now: no framing (clickjacking) and HSTS, without includeSubDomains
 * or preload so dev.* and other subdomains aren't affected.
 * Everything else is Content-Security-Policy-Report-Only: browsers report
 * (in the console) what the real policy would block, while sign-in, payment
 * and images are tested. Switch it to Content-Security-Policy before launch.
 */

// The inline script in index.html that applies the saved theme before first
// paint. Its hash changes whenever that script changes (the test catches it).
export const THEME_SCRIPT_HASH = "'sha256-lwdJqodghUar5WHgIXS4wb3J1zWXLSC31rMQWVCWd6w='";

const IMAGE_HOSTS = [
  'https://images.thelanternlibraryy.com', // R2, production
  'https://pub-0e142dff870048d0b4412277096e8bf5.r2.dev', // R2, dev
  'https://*.cdninstagram.com', // Instagram feed
  'https://*.fbcdn.net',
  'https://images.pexels.com', // homepage photos
  'https://*.googleusercontent.com', // Google account pictures
];
const API_HOSTS = ['https://api.thelanternlibraryy.com', 'https://api-dev.thelanternlibraryy.com'];
const GOOGLE_SIGN_IN = 'https://accounts.google.com/gsi/';
const RAZORPAY = 'https://*.razorpay.com';
// Where the browser sends error reports when VITE_SENTRY_DSN is set (one
// project-specific subdomain per region).
const SENTRY_INGEST = [
  'https://*.ingest.sentry.io',
  'https://*.ingest.us.sentry.io',
  'https://*.ingest.de.sentry.io',
];

const directives: Array<[string, string[]]> = [
  ['default-src', ["'self'"]],
  [
    'script-src',
    ["'self'", THEME_SCRIPT_HASH, `${GOOGLE_SIGN_IN}client`, 'https://checkout.razorpay.com'],
  ],
  // React and the pre-rendered page text use style="" attributes.
  ['style-src', ["'self'", "'unsafe-inline'", `${GOOGLE_SIGN_IN}style`]],
  // data: for inline SVG icons, blob: for photo previews before upload.
  ['img-src', ["'self'", 'data:', 'blob:', ...IMAGE_HOSTS, RAZORPAY]],
  ['font-src', ["'self'", 'data:']],
  ['connect-src', ["'self'", ...API_HOSTS, GOOGLE_SIGN_IN, RAZORPAY, ...SENTRY_INGEST]],
  ['frame-src', [GOOGLE_SIGN_IN, RAZORPAY]],
  ['worker-src', ["'self'", 'blob:']],
  ['form-action', ["'self'", RAZORPAY]],
  ['base-uri', ["'self'"]],
  ['object-src', ["'none'"]],
  ['frame-ancestors', ["'none'"]],
];

export const REPORT_ONLY_CSP = directives
  .map(([name, sources]) => `${name} ${sources.join(' ')}`)
  .join('; ');

export const SECURITY_HEADERS: Record<string, string> = {
  // Enforced: nobody may put the site in a frame.
  'Content-Security-Policy': "frame-ancestors 'none'",
  'X-Frame-Options': 'DENY',
  // One year, this host only, no preload list.
  'Strict-Transport-Security': 'max-age=31536000',
  'Content-Security-Policy-Report-Only': REPORT_ONLY_CSP,
};

/** The same response with the security headers added. */
export function withSecurityHeaders(response: Response): Response {
  // A copy: the headers of a response from next() can't be changed.
  const copy = new Response(response.body, response);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) copy.headers.set(name, value);
  return copy;
}
