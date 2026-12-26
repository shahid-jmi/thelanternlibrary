import logger from '../../common/utils/logger.js';
import { reportError } from '../../common/alerts/alerts.js';
import Order, { type OrderLean } from '../orders/order.model.js';
import { recordGatewayPayment } from '../orders/order.service.js';
import { normalizeOrder } from '../orders/order.mapper.js';
import GiftCardPurchase, {
  type GiftCardPurchaseLean,
} from '../gift-cards/giftCardPurchase.model.js';
import { reconcileGiftCardPayment } from '../gift-cards/giftCardPurchase.service.js';
import { listPayments, PAYMENTS_PAGE_SIZE, razorpayEnabled } from './razorpay.client.js';

// How far back each run looks. Runs are every 15 minutes, so a payment is
// looked at many times; three days also covers a long Razorpay or database
// outage.
export const RECONCILE_LOOKBACK_MS = 72 * 60 * 60 * 1000;
// A page limit, so a run always ends (10,000 payments in three days).
const MAX_PAGES = 100;

export interface ReconcileSummary {
  checked: number;
  repaired: number;
  needsReview: number;
  unmatched: number;
}

/**
 * The payment check: every payment Razorpay captured recently is matched to
 * its order or gift card purchase, and one our database doesn't show as paid
 * is recorded, through the same guarded claims the checkout callback and the
 * webhook use. So running it twice, or alongside them, records each payment
 * once: stock, coupons, gift cards and emails happen once. It never refunds;
 * anything it can't apply is flagged and alerted to the shop once.
 * Returns how many payments it repaired.
 */
export const reconcileOnlinePayments = async (now = new Date()): Promise<ReconcileSummary> => {
  const summary: ReconcileSummary = { checked: 0, repaired: 0, needsReview: 0, unmatched: 0 };
  if (!razorpayEnabled()) return summary;

  const from = new Date(now.getTime() - RECONCILE_LOOKBACK_MS);
  for (let page = 0; page < MAX_PAGES; page += 1) {
    // A Razorpay failure ends the run (thrown to the job, which reports it);
    // the next run looks at the same window again.
    const payments = await listPayments(from, now, page * PAYMENTS_PAGE_SIZE);
    for (const payment of payments) {
      if (payment.status !== 'captured' || !payment.order_id) continue;
      summary.checked += 1;
      try {
        const purchase = await GiftCardPurchase.findOne({ razorpayOrderId: payment.order_id })
          .lean<GiftCardPurchaseLean>()
          .exec();
        if (purchase) {
          const outcome = await reconcileGiftCardPayment(purchase, payment.id, now);
          if (outcome === 'issued') summary.repaired += 1;
          if (outcome === 'needs_review') summary.needsReview += 1;
          continue;
        }
        const order = await Order.findOne({ 'gateway.orderId': payment.order_id })
          .lean<OrderLean>()
          .exec();
        if (!order) {
          // Not one of ours: another environment or tool on the same
          // Razorpay account. Nothing here to repair.
          summary.unmatched += 1;
          continue;
        }
        const outcome = await recordGatewayPayment(normalizeOrder(order), payment.id);
        if (outcome === 'recorded') {
          summary.repaired += 1;
          logger.warn(
            { orderId: order._id, paymentId: payment.id },
            'Payment check recorded a payment the order was missing'
          );
        }
        if (outcome === 'needs_review') summary.needsReview += 1;
      } catch (error) {
        // One bad record never stops the rest; it's tried again next run.
        reportError(error, 'Payment check failed for a payment', 'payment', {
          paymentId: payment.id,
        });
      }
    }
    if (payments.length < PAYMENTS_PAGE_SIZE) break;
  }
  if (summary.repaired > 0 || summary.needsReview > 0) logger.info(summary, 'Payment check done');
  return summary;
};
