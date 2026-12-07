import mongoose, { Schema, type Types } from 'mongoose';

// Where someone signed up, so the shop can see what works.
export const NEWSLETTER_SOURCES = ['footer', 'checkout', 'account'] as const;
export type NewsletterSource = (typeof NEWSLETTER_SOURCES)[number];

export const NEWSLETTER_STATUSES = ['subscribed', 'unsubscribed'] as const;
export type NewsletterStatus = (typeof NEWSLETTER_STATUSES)[number];

// Someone who asked for the occasional email (new arrivals, gatherings,
// offers). The emails themselves are sent from a mailing tool (Brevo,
// Mailchimp…) using the exported list; this keeps the consent record.
export interface NewsletterSubscriberAttrs {
  email: string;
  name: string;
  source: NewsletterSource;
  status: NewsletterStatus;
  // Linked account, when they were signed in.
  customer: Types.ObjectId | null;
  // For the one-click unsubscribe link in the welcome email.
  unsubscribeToken: string;
  subscribedAt: Date;
  unsubscribedAt: Date | null;
}

export interface NewsletterSubscriberLean extends NewsletterSubscriberAttrs {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const subscriberSchema = new Schema<NewsletterSubscriberAttrs>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, trim: true, default: '' },
    source: { type: String, enum: NEWSLETTER_SOURCES, required: true },
    status: { type: String, enum: NEWSLETTER_STATUSES, default: 'subscribed' },
    customer: { type: Schema.Types.ObjectId, ref: 'Customer', default: null },
    unsubscribeToken: { type: String, required: true, unique: true },
    subscribedAt: { type: Date, required: true },
    unsubscribedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false }
);

subscriberSchema.index({ status: 1, subscribedAt: -1 });

const NewsletterSubscriber = mongoose.model('NewsletterSubscriber', subscriberSchema);

export default NewsletterSubscriber;
