import env from '../../config/env.js';
import logger from '../../common/utils/logger.js';
import { sendMail } from '../../common/services/mail.service.js';
import { effectiveThreshold } from '../../common/utils/stock.js';
import { getSettings } from '../settings/settings.service.js';
import { loadCatalogItem, type ItemRef } from '../catalog/catalog.service.js';

// True when a stock change crossed down into "low" (or sold out), not when it
// was already low — so each drop sends one email, not one per sale.
export const crossedLowStock = (
  stockBefore: number,
  stockAfter: number,
  threshold: number
): boolean => {
  if (stockAfter >= stockBefore) return false;
  const becameLow = stockBefore > threshold && stockAfter <= threshold;
  const soldOut = stockBefore > 0 && stockAfter === 0;
  return becameLow || soldOut;
};

// Emails the shop's notification address when an item runs low or sells out.
export const checkLowStock = async (
  ref: ItemRef,
  stockBefore: number,
  stockAfter: number
): Promise<boolean> => {
  const [settings, item] = await Promise.all([getSettings(), loadCatalogItem(ref)]);
  if (!settings.notificationEmail || !item) return false;
  const threshold = effectiveThreshold(item, settings.inventory.defaultLowStockThreshold);
  if (!crossedLowStock(stockBefore, stockAfter, threshold)) return false;

  const soldOut = stockAfter === 0;
  const subject = soldOut
    ? `Sold out: ${item.title}`
    : `Low stock: ${item.title} (${stockAfter} left)`;
  const line = soldOut
    ? `${item.title} has just sold out.`
    : `${item.title} is down to ${stockAfter} (your low-stock level is ${threshold}).`;
  const url = `${env.frontendUrl}/admin/dashboard?tab=stock`;
  await sendMail({
    to: settings.notificationEmail,
    subject,
    text: `${line}\n\nRestock it in the admin: ${url}`,
    html: `<p>${line.replace(/</g, '&lt;')}</p><p><a href="${url}">Restock it in the admin</a></p>`,
  });
  return true;
};

// Fire-and-forget: an email problem must never fail an order or stock change.
export const queueLowStockCheck = (ref: ItemRef, stockBefore: number, stockAfter: number): void => {
  checkLowStock(ref, stockBefore, stockAfter).catch((error: unknown) =>
    logger.error({ err: error }, 'Low-stock check failed')
  );
};
