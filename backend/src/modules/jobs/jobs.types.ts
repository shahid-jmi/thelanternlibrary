// Events the jobs function (src/jobs.ts) accepts. Scheduled ones come from
// EventBridge with a fixed input; password resets are async-invoked by the API.
export type PasswordResetAudience = 'admin' | 'customer';

export type JobEvent =
  | { job: 'order-expiry' }
  | { job: 'cart-reminders' }
  | { job: 'password-reset'; audience: PasswordResetAudience; email: string };
