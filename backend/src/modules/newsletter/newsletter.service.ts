import { randomBytes } from 'node:crypto';
import { Types } from 'mongoose';
import env from '../../config/env.js';
import { runInBackground } from '../../common/utils/backgroundTasks.js';
import NotFoundError from '../../common/errors/NotFoundError.js';
import ConflictError from '../../common/errors/ConflictError.js';
import { escapeRegex } from '../../common/utils/regex.js';
import { toCsv } from '../../common/utils/csv.js';
import { assertBytesFit, assertRowsFit } from '../../common/utils/exportLimits.js';
import { listUnsubscribeHeaders } from '../../common/utils/listUnsubscribe.js';
import { sendMail } from '../../common/services/mail.service.js';
import { getSettings } from '../settings/settings.service.js';
import { newsletterWelcomeEmail } from './newsletterWelcome.email.js';
import NewsletterSubscriber, {
  type NewsletterSource,
  type NewsletterStatus,
  type NewsletterSubscriberLean,
} from './newsletter.model.js';
import { pageWindow } from '../../common/utils/paging.js';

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

// RFC 8058 one-click unsubscribe; see listUnsubscribeHeaders.
export const unsubscribeHeaders = (token: string): Record<string, string> =>
  listUnsubscribeHeaders(
    unsubscribeUrl(token),
    `/newsletter/one-click?token=${encodeURIComponent(token)}`
  );

const sendWelcomeEmail = async (subscriber: NewsletterSubscriberLean): Promise<void> => {
  const { store } = await getSettings();
  await sendMail({
    to: subscriber.email,
    headers: unsubscribeHeaders(subscriber.unsubscribeToken),
    ...newsletterWelcomeEmail(
      subscriber.name,
      store.name,
      unsubscribeUrl(subscriber.unsubscribeToken)
    ),
  });
};

export const isNewsletterOpen = async (): Promise<boolean> =>
  (await getSettings()).newsletter.enabled;

/** For the sign-up forms: refuses while the shop has the newsletter switched off. */
export const assertNewsletterOpen = async (): Promise<void> => {
  if (!(await isNewsletterOpen())) {
    throw new ConflictError("The newsletter isn't taking sign-ups right now.");
  }
};

// Adds someone to the list, or welcomes them back if they had left. Asking
// again while already subscribed changes nothing (and sends nothing).
// While the newsletter is switched off it does nothing at all (a checkout
// tick from a page loaded before the switch is just dropped).
// Returns whether they were newly added.
export const subscribe = async (input: {
  email: string;
  name?: string;
  source: NewsletterSource;
  customerId?: string | null;
}): Promise<{ added: boolean }> => {
  if (!(await isNewsletterOpen())) return { added: false };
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

  runInBackground(sendWelcomeEmail(saved!), 'Failed to send newsletter welcome email');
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
      .skip(pageWindow(query).skip)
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

// Everyone currently subscribed, ready to import into a mailing tool.
export const exportSubscribersCsv = async (): Promise<string> => {
  assertRowsFit(
    await NewsletterSubscriber.countDocuments({ status: 'subscribed' }).exec(),
    'subscribers',
    'Export them from the database directly, or ask for a split export.'
  );
  const subscribers = await NewsletterSubscriber.find({ status: 'subscribed' })
    .sort({ subscribedAt: 1 })
    .lean<NewsletterSubscriberLean[]>()
    .exec();
  const rows = [
    ['email', 'name', 'source', 'subscribed_at'],
    ...subscribers.map((s) => [s.email, s.name, s.source, s.subscribedAt.toISOString()]),
  ];
  return assertBytesFit(toCsv(rows), 'Ask for a split export.');
};

export const deleteSubscriber = async (id: string): Promise<void> => {
  const deleted = await NewsletterSubscriber.findByIdAndDelete(id).exec();
  if (!deleted) throw new NotFoundError('Subscriber not found');
};
