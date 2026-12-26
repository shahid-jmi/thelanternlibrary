// Events the jobs function (src/jobs.ts) accepts. Scheduled ones come from
// EventBridge with a fixed input; password resets and emails are async-invoked
// by the API.
export type PasswordResetAudience = 'admin' | 'customer';

/** A ready-to-send email (the shape of mail.service's MailMessage). */
export interface QueuedMail {
  to: string;
  subject: string;
  text: string;
  html: string;
  headers?: Record<string, string>;
}

export type JobEvent =
  | { job: 'order-expiry' }
  | { job: 'payment-reconcile' }
  | { job: 'image-cleanup' }
  | { job: 'cart-reminders' }
  | { job: 'password-reset'; audience: PasswordResetAudience; email: string }
  | { job: 'send-email'; message: QueuedMail };
