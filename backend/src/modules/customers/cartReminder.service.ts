import { randomBytes } from 'node:crypto';
import env from '../../config/env.js';
import logger from '../../common/utils/logger.js';
import { listUnsubscribeHeaders } from '../../common/utils/listUnsubscribe.js';
import { sendMail } from '../../common/services/mail.service.js';
import { getSettings } from '../settings/settings.service.js';
import { itemKey, loadCatalogItems } from '../catalog/catalog.service.js';
import { cartReminderEmail } from './cartReminder.email.js';
import Customer, { type CustomerLean } from './customer.model.js';

export const cartRemindersUnsubscribeUrl = (token: string): string =>
  `${env.frontendUrl}/cart-reminders/unsubscribe?token=${encodeURIComponent(token)}`;

// RFC 8058 one-click unsubscribe; see listUnsubscribeHeaders.
export const cartRemindersUnsubscribeHeaders = (token: string): Record<string, string> =>
  listUnsubscribeHeaders(
    cartRemindersUnsubscribeUrl(token),
    `/customer/cart-reminders/one-click?token=${encodeURIComponent(token)}`
  );

// From the link in a reminder. An unknown token is treated as done, so the
// page never reveals whether an address has an account.
export const unsubscribeCartRemindersByToken = async (token: string): Promise<void> => {
  await Customer.updateOne(
    { cartRemindersToken: token },
    { $set: { cartRemindersOptOut: true } }
  ).exec();
};

// One gentle "you left these in your cart" email per cart, to signed-in
// customers whose cart hasn't changed for the configured delay. Only
// confirmed email addresses (verified, or signed in with Google/Facebook),
// never to someone who switched these off. Each customer is claimed with a
// guarded update, so it's safe to run on several servers. Returns how many
// emails were sent.
export const sendCartReminders = async (now = new Date(), batchSize = 50): Promise<number> => {
  const { cartReminders, store } = await getSettings();
  if (!cartReminders.enabled) return 0;

  const cutoff = new Date(now.getTime() - cartReminders.delayHours * 60 * 60 * 1000);
  const due = await Customer.find({
    isActive: true,
    cartRemindersOptOut: { $ne: true },
    cartReminderSentAt: null,
    cartUpdatedAt: { $ne: null, $lte: cutoff },
    'cart.0': { $exists: true },
    $or: [
      { emailVerifiedAt: { $ne: null } },
      { googleId: { $type: 'string' } },
      { facebookId: { $type: 'string' } },
    ],
  })
    .limit(batchSize)
    .lean<CustomerLean[]>()
    .exec();

  let sent = 0;
  for (const customer of due) {
    // Claim first: a change to the cart in the meantime (new cartUpdatedAt)
    // means it isn't abandoned after all. The first reminder also hands out
    // the customer's unsubscribe token.
    const unsubscribeToken = customer.cartRemindersToken ?? randomBytes(24).toString('base64url');
    const claimed = await Customer.updateOne(
      { _id: customer._id, cartReminderSentAt: null, cartUpdatedAt: customer.cartUpdatedAt },
      { $set: { cartReminderSentAt: now, cartRemindersToken: unsubscribeToken } }
    ).exec();
    if (claimed.modifiedCount === 0) continue;

    try {
      const refs = customer.cart.map((line) => ({
        itemType: line.itemType,
        itemId: line.item.toString(),
      }));
      const catalog = await loadCatalogItems(refs);
      const items = customer.cart
        .map((line) => ({
          line,
          item: catalog.get(itemKey({ itemType: line.itemType, itemId: line.item.toString() })),
        }))
        .filter(({ item }) => item && item.isAvailable && (item.stock === null || item.stock > 0));
      // Nothing left to buy: no point reminding.
      if (items.length === 0) continue;

      await sendMail({
        to: customer.email,
        headers: cartRemindersUnsubscribeHeaders(unsubscribeToken),
        ...cartReminderEmail(
          customer.name,
          items.map(({ line, item }) => ({
            title: item!.title,
            price: item!.price,
            coverImageUrl: item!.coverImageUrl,
            quantity: line.quantity,
            personalized: Boolean(line.personalization),
          })),
          store.name,
          cartRemindersUnsubscribeUrl(unsubscribeToken)
        ),
      });
      sent += 1;
    } catch (error) {
      // Left marked as sent: better one missed reminder than a repeat.
      logger.error({ err: error, customerId: customer._id }, 'Failed to send cart reminder');
    }
  }
  return sent;
};
