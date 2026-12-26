/**
 * Finds stored links a browser shouldn't open: anything that isn't an
 * ordinary http(s) web address (javascript:, data:, a bare word...). Today
 * the only link people type in is an order's tracking link; images come
 * from our own R2 uploads and Instagram posts are checked as they're read.
 *
 *   npm run find-unsafe-links            # report only, change nothing
 *   npm run find-unsafe-links -- --clear # report, then blank them
 *
 * Reported first, always, so you can see what was there before it goes.
 * Cleared links are recorded in the order's internal notes. Pages and
 * emails already hide these links, so clearing is tidying, not urgent.
 */
import { pathToFileURL } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import Order from '../modules/orders/order.model.js';
import { isHttpUrl } from '../common/validation/httpUrl.js';

export interface UnsafeLink {
  orderId: string;
  orderNumber: string;
  trackingUrl: string;
}

export const findUnsafeTrackingLinks = async (): Promise<UnsafeLink[]> => {
  const orders = await Order.find(
    { 'shipment.trackingUrl': { $type: 'string', $ne: '' } },
    { orderNumber: 1, 'shipment.trackingUrl': 1 }
  )
    .lean<Array<{ _id: unknown; orderNumber: string; shipment: { trackingUrl: string } }>>()
    .exec();
  return orders
    .filter((order) => !isHttpUrl(order.shipment.trackingUrl))
    .map((order) => ({
      orderId: String(order._id),
      orderNumber: order.orderNumber,
      trackingUrl: order.shipment.trackingUrl,
    }));
};

export const clearUnsafeTrackingLinks = async (links: UnsafeLink[]): Promise<number> => {
  let cleared = 0;
  for (const link of links) {
    // Only if it still holds the value reported, so a fresh edit isn't lost.
    const result = await Order.updateOne(
      { _id: link.orderId, 'shipment.trackingUrl': link.trackingUrl },
      {
        $set: { 'shipment.trackingUrl': null },
        $push: {
          internalNotes: {
            text: `Tracking link removed (not an http/https address): ${link.trackingUrl.slice(0, 200)}`,
            byEmail: null,
            at: new Date(),
          },
        },
      }
    ).exec();
    cleared += result.modifiedCount;
  }
  return cleared;
};

const run = async () => {
  const clear = process.argv.includes('--clear');
  await connectDatabase();
  const links = await findUnsafeTrackingLinks();
  console.log(`Orders with an unsafe tracking link: ${links.length}`);
  // JSON.stringify shows hidden characters and keeps the value on one line.
  for (const link of links) {
    console.log(`  ${link.orderNumber} (${link.orderId}): ${JSON.stringify(link.trackingUrl)}`);
  }
  if (!clear) {
    console.log('Report only: nothing was changed. Re-run with --clear to blank them.');
    return;
  }
  console.log(`Cleared: ${await clearUnsafeTrackingLinks(links)}`);
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  run()
    .catch((error: unknown) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => disconnectDatabase());
}
