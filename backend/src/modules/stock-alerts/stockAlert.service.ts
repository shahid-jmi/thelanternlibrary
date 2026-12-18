import { Types } from 'mongoose';
import env from '../../config/env.js';
import logger from '../../common/utils/logger.js';
import { runInBackground } from '../../common/utils/backgroundTasks.js';
import NotFoundError from '../../common/errors/NotFoundError.js';
import { sendMail } from '../../common/services/mail.service.js';
import { loadCatalogItem, type CatalogItem, type ItemRef } from '../catalog/catalog.service.js';
import StockAlert, { type StockAlertLean } from './stockAlert.model.js';

const isOrderable = (item: CatalogItem): boolean =>
  item.isAvailable && (item.stock === null || item.stock > 0);

export const subscribe = async (
  ref: ItemRef,
  email: string,
  customerId: string | null
): Promise<{ message: string }> => {
  const item = await loadCatalogItem(ref);
  if (!item) throw new NotFoundError('Item not found');
  if (isOrderable(item)) return { message: 'Good news: this is in stock now' };

  // Upsert, so asking twice is harmless.
  await StockAlert.updateOne(
    { itemType: ref.itemType, item: item._id, email, notifiedAt: null },
    {
      $setOnInsert: {
        itemType: ref.itemType,
        item: item._id,
        email,
        notifiedAt: null,
      },
      $set: { customer: customerId ? new Types.ObjectId(customerId) : null },
    },
    { upsert: true }
  ).exec();
  return { message: "We'll email you when it's back" };
};

const itemUrl = (item: CatalogItem) =>
  `${env.frontendUrl}/${item.itemType === 'book' ? 'book' : 'product'}/${item._id.toString()}`;

const sendBackInStockEmail = async (to: string, item: CatalogItem): Promise<void> => {
  const url = itemUrl(item);
  const subject = `Back in stock: ${item.title} — The Lantern Library`;
  const intro = `Good news: ${item.title} is back in stock. Copies are limited, so it may not last long.`;
  await sendMail({
    to,
    subject,
    text: `${intro}\n\n${url}\n\nYou're receiving this because you asked to be told when it returned.`,
    html: `<p>${intro}</p><p><a href="${url}">${url}</a></p><p>You're receiving this because you asked to be told when it returned.</p>`,
  });
};

// Emails everyone waiting on an item, once it can be bought again. Called
// after any stock increase or when an item is made available; does nothing
// if the item still can't be ordered or no one is waiting.
export const notifyIfBackInStock = async (ref: ItemRef): Promise<number> => {
  const pending = await StockAlert.find({
    itemType: ref.itemType,
    item: ref.itemId,
    notifiedAt: null,
  })
    .lean<StockAlertLean[]>()
    .exec();
  if (pending.length === 0) return 0;

  const item = await loadCatalogItem(ref);
  if (!item || !isOrderable(item)) return 0;

  let sent = 0;
  for (const alert of pending) {
    try {
      await sendBackInStockEmail(alert.email, item);
      await StockAlert.updateOne({ _id: alert._id }, { $set: { notifiedAt: new Date() } }).exec();
      sent += 1;
    } catch (error) {
      // Left pending, so the next restock tries again.
      logger.error({ err: error, alertId: alert._id }, 'Failed to send back-in-stock email');
    }
  }
  return sent;
};

// Fire-and-forget wrapper for stock and availability changes: an email
// problem must never fail the admin's save.
export const queueBackInStockCheck = (ref: ItemRef): void => {
  runInBackground(notifyIfBackInStock(ref), 'Back-in-stock check failed');
};

export const countWaiting = async (ref: ItemRef): Promise<number> =>
  StockAlert.countDocuments({ itemType: ref.itemType, item: ref.itemId, notifiedAt: null }).exec();
