import { randomBytes } from 'node:crypto';
import { Types } from 'mongoose';
import env from '../../config/env.js';
import logger from '../../common/utils/logger.js';
import NotFoundError from '../../common/errors/NotFoundError.js';
import { escapeRegex } from '../../common/utils/regex.js';
import { sendMail } from '../../common/services/mail.service.js';
import { getSettings } from '../settings/settings.service.js';
import NewsletterSubscriber, {
  type NewsletterSource,
  type NewsletterStatus,
  type NewsletterSubscriberLean,
} from './newsletter.model.js';

export interface AdminSubscriberDto {
  _id: Types.ObjectId;
  email: string;
  name: string;
  source: NewsletterSource;
  status: NewsletterStatus;
  subscribedAt: Date;
  unsubscribedAt: Date | null;
}

const toAdminDto = (subscriber: NewsletterSubscriberLean): AdminSubscriberDto => ({
  _id: subscriber._id,
  email: subscriber.email,
  name: subscriber.name,
  source: subscriber.source,
  status: subscriber.status,
  subscribedAt: subscriber.subscribedAt,
  unsubscribedAt: subscriber.unsubscribedAt,
});

const newToken = () => randomBytes(24).toString('base64url');

export const unsubscribeUrl = (token: string): string =>
  `${env.frontendUrl}/newsletter/unsubscribe?token=${encodeURIComponent(token)}`;

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const sendWelcomeEmail = async (subscriber: NewsletterSubscriberLean): Promise<void> => {
  const { store } = await getSettings();
  const link = unsubscribeUrl(subscriber.unsubscribeToken);
  const greeting = subscriber.name ? `Hi ${subscriber.name},` : 'Hello,';
  const intro = `Thank you for joining the ${store.name} letter. Now and then we'll write about new arrivals, gatherings and the occasional offer. Never more than a few times a month.`;
  await sendMail({
    to: subscriber.email,
    subject: `You're on the ${store.name} list`,
    text: `${greeting}\n\n${intro}\n\nChanged your mind? Unsubscribe here: ${link}`,
    html: `<p>${escapeHtml(greeting)}</p><p>${escapeHtml(intro)}</p><p>Changed your mind? <a href="${escapeHtml(link)}">Unsubscribe here</a>.</p>`,
  });
};

// Adds someone to the list, or welcomes them back if they had left. Asking
// again while already subscribed changes nothing (and sends nothing).
// Returns whether they were newly added.
export const subscribe = async (input: {
  email: string;
  name?: string;
  source: NewsletterSource;
  customerId?: string | null;
}): Promise<{ added: boolean }> => {
  const email = input.email.trim().toLowerCase();
  const existing = await NewsletterSubscriber.findOne({ email })
    .lean<NewsletterSubscriberLean>()
    .exec();
  if (existing?.status === 'subscribed') {
    // Link an account that signed up as a guest earlier.
    if (input.customerId && !existing.customer) {
      await NewsletterSubscriber.updateOne(
        { _id: existing._id },
        { $set: { customer: new Types.ObjectId(input.customerId) } }
      ).exec();
    }
    return { added: false };
  }

  const now = new Date();
  const saved = await NewsletterSubscriber.findOneAndUpdate(
    { email },
    {
      $set: {
        status: 'subscribed',
        source: input.source,
        subscribedAt: now,
        unsubscribedAt: null,
        ...(input.name ? { name: input.name.trim() } : {}),
        ...(input.customerId ? { customer: new Types.ObjectId(input.customerId) } : {}),
      },
      $setOnInsert: { email, unsubscribeToken: newToken() },
    },
    { upsert: true, new: true }
  )
    .lean<NewsletterSubscriberLean>()
    .exec();

  sendWelcomeEmail(saved!).catch((error: unknown) =>
    logger.error({ err: error }, 'Failed to send newsletter welcome email')
  );
  return { added: true };
};

const markUnsubscribed = { $set: { status: 'unsubscribed', unsubscribedAt: new Date() } };

// From the link in an email. An unknown token is treated as done, so the
// page never reveals whether an address is on the list.
export const unsubscribeByToken = async (token: string): Promise<void> => {
  await NewsletterSubscriber.updateOne(
    { unsubscribeToken: token, status: 'subscribed' },
    markUnsubscribed
  ).exec();
};

export const unsubscribeByEmail = async (email: string): Promise<void> => {
  await NewsletterSubscriber.updateOne(
    { email: email.toLowerCase(), status: 'subscribed' },
    markUnsubscribed
  ).exec();
};

export const isSubscribed = async (email: string): Promise<boolean> =>
  (await NewsletterSubscriber.exists({
    email: email.toLowerCase(),
    status: 'subscribed',
  }).exec()) !== null;

// ── Admin ───────────────────────────────────────────────────────────────────

export interface SubscriberPage {
  subscribers: AdminSubscriberDto[];
  total: number;
  page: number;
  pageSize: number;
  counts: { subscribed: number; unsubscribed: number };
}

export const listSubscribers = async (query: {
  status: NewsletterStatus | 'all';
  search?: string;
  page: number;
  pageSize: number;
}): Promise<SubscriberPage> => {
  const filter: Record<string, unknown> = query.status === 'all' ? {} : { status: query.status };
  if (query.search) filter.email = { $regex: escapeRegex(query.search), $options: 'i' };
  const [subscribers, total, subscribed, unsubscribed] = await Promise.all([
    NewsletterSubscriber.find(filter)
      .sort({ subscribedAt: -1, _id: -1 })
      .skip((query.page - 1) * query.pageSize)
      .limit(query.pageSize)
      .lean<NewsletterSubscriberLean[]>()
      .exec(),
    NewsletterSubscriber.countDocuments(filter).exec(),
    NewsletterSubscriber.countDocuments({ status: 'subscribed' }).exec(),
    NewsletterSubscriber.countDocuments({ status: 'unsubscribed' }).exec(),
  ]);
  return {
    subscribers: subscribers.map(toAdminDto),
    total,
    page: query.page,
    pageSize: query.pageSize,
    counts: { subscribed, unsubscribed },
  };
};

// A spreadsheet-safe CSV cell: quoted, and a leading = + - @ neutralised so
// Excel/Sheets never run it as a formula.
const csvCell = (value: string): string => {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
};

// Everyone currently subscribed, ready to import into a mailing tool.
export const exportSubscribersCsv = async (): Promise<string> => {
  const subscribers = await NewsletterSubscriber.find({ status: 'subscribed' })
    .sort({ subscribedAt: 1 })
    .lean<NewsletterSubscriberLean[]>()
    .exec();
  const rows = [
    ['email', 'name', 'source', 'subscribed_at'],
    ...subscribers.map((s) => [s.email, s.name, s.source, s.subscribedAt.toISOString()]),
  ];
  return `${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
};

export const deleteSubscriber = async (id: string): Promise<void> => {
  const deleted = await NewsletterSubscriber.findByIdAndDelete(id).exec();
  if (!deleted) throw new NotFoundError('Subscriber not found');
};
