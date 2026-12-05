import env from '../../config/env.js';
import logger from '../../common/utils/logger.js';
import { sendMail } from '../../common/services/mail.service.js';
import { getSettings } from '../settings/settings.service.js';
import { itemKey, loadCatalogItems } from '../catalog/catalog.service.js';
import Customer, { type CustomerLean } from './customer.model.js';

const rupees = (amount: number): string => `₹${amount.toLocaleString('en-IN')}`;

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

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
    // means it isn't abandoned after all.
    const claimed = await Customer.updateOne(
      { _id: customer._id, cartReminderSentAt: null, cartUpdatedAt: customer.cartUpdatedAt },
      { $set: { cartReminderSentAt: now } }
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

      const cartUrl = `${env.frontendUrl}/cart`;
      const accountUrl = `${env.frontendUrl}/account`;
      const lines = [
        `Hi ${customer.name},`,
        '',
        'You left a few things in your cart. They are still waiting for you:',
        '',
        ...items.map(
          ({ line, item }) => `${line.quantity} × ${item!.title} — ${rupees(item!.price)}`
        ),
        '',
        `Finish your order: ${cartUrl}`,
        '',
        `Thank you, ${store.name}`,
        '',
        `Don't want these reminders? Switch them off in your account: ${accountUrl}`,
      ];
      await sendMail({
        to: customer.email,
        subject: `Still thinking it over? Your cart at ${store.name}`,
        text: lines.join('\n'),
        html: lines
          .map((line) => {
            if (!line) return '';
            const url = [cartUrl, accountUrl].find((candidate) => line.endsWith(candidate));
            if (url) {
              const label = line.slice(0, -url.length);
              return `<p>${escapeHtml(label)}<a href="${escapeHtml(url)}">${escapeHtml(url)}</a></p>`;
            }
            return `<p>${escapeHtml(line)}</p>`;
          })
          .join(''),
      });
      sent += 1;
    } catch (error) {
      // Left marked as sent: better one missed reminder than a repeat.
      logger.error({ err: error, customerId: customer._id }, 'Failed to send cart reminder');
    }
  }
  return sent;
};
