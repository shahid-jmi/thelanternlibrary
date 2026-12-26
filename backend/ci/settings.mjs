// The backend's settings as GitHub stores them for automatic deploys.
//
// Each stack parameter (template.yaml) is one GitHub entry, prefixed with the
// stage: DEV_MONGO_URI, PROD_MONGO_URI, ... Passwords and keys are Actions
// *secrets* (write-only); everything else is an Actions *variable*, which you
// can read and edit on the same GitHub page. Names match the backend's own
// environment variables.
//
// Used by write-params.mjs (in the workflow) and push-github-settings.mjs.

/** @type {{ param: string, name: string, secret: boolean, required?: boolean }[]} */
export const SETTINGS = [
  { param: 'MongoUri', name: 'MONGO_URI', secret: true, required: true },
  { param: 'JwtSecret', name: 'JWT_SECRET', secret: true, required: true },
  { param: 'CorsOrigin', name: 'CORS_ORIGIN', secret: false },
  { param: 'FrontendUrl', name: 'FRONTEND_URL', secret: false },
  { param: 'LogLevel', name: 'LOG_LEVEL', secret: false },

  { param: 'R2AccountId', name: 'R2_ACCOUNT_ID', secret: false, required: true },
  { param: 'R2BucketName', name: 'R2_BUCKET_NAME', secret: false, required: true },
  { param: 'R2PublicUrl', name: 'R2_PUBLIC_URL', secret: false },
  { param: 'R2AccessKeyId', name: 'R2_ACCESS_KEY_ID', secret: true, required: true },
  { param: 'R2SecretAccessKey', name: 'R2_SECRET_ACCESS_KEY', secret: true, required: true },

  { param: 'SmtpHost', name: 'SMTP_HOST', secret: false },
  { param: 'SmtpPort', name: 'SMTP_PORT', secret: false },
  { param: 'SmtpUser', name: 'SMTP_USER', secret: false },
  { param: 'SmtpFrom', name: 'SMTP_FROM', secret: false },
  { param: 'SmtpPassword', name: 'SMTP_PASSWORD', secret: true },

  { param: 'GoogleClientId', name: 'GOOGLE_CLIENT_ID', secret: false },
  { param: 'FacebookAppId', name: 'FACEBOOK_APP_ID', secret: false },
  { param: 'FacebookAppSecret', name: 'FACEBOOK_APP_SECRET', secret: true },
  { param: 'InstagramUserId', name: 'INSTAGRAM_USER_ID', secret: false },
  { param: 'InstagramAccessToken', name: 'INSTAGRAM_ACCESS_TOKEN', secret: true },

  { param: 'RazorpayKeyId', name: 'RAZORPAY_KEY_ID', secret: false },
  { param: 'RazorpayKeySecret', name: 'RAZORPAY_KEY_SECRET', secret: true },
  { param: 'RazorpayWebhookSecret', name: 'RAZORPAY_WEBHOOK_SECRET', secret: true },

  { param: 'SentryDsn', name: 'SENTRY_DSN', secret: true },

  { param: 'ApiDomainName', name: 'API_DOMAIN_NAME', secret: false },
  { param: 'ApiCertificateArn', name: 'API_CERTIFICATE_ARN', secret: false },
  { param: 'ApiReservedConcurrency', name: 'API_RESERVED_CONCURRENCY', secret: false },
  { param: 'AlarmEmail', name: 'ALARM_EMAIL', secret: false },
];

export const prefixFor = (stage) => {
  if (stage === 'dev') return 'DEV';
  if (stage === 'prod') return 'PROD';
  throw new Error(`Unknown stage "${stage}" (use dev or prod)`);
};

// A single-quoted YAML scalar: the only escape is '' for '.
export const yamlQuote = (value) => `'${String(value).replace(/'/g, "''")}'`;
