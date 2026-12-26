// The orders service: what the routes, jobs and other modules call. The work
// itself is split by job across order.quote, order.place, order.payments,
// order.admin, order.returns and order.customer (shared helpers in order.helpers).
export { PAYMENT_WINDOW_MINUTES } from './order.helpers.js';
export { codFor, quoteOrder } from './order.quote.js';
export type {
  LineProblemKind,
  OrderQuote,
  PricedLine,
  QuoteCod,
  QuoteCoupon,
} from './order.quote.js';
export {
  confirmOnlinePayment,
  expireUnpaidOrders,
  getPaymentSession,
  handleRazorpayWebhook,
  markOrderPaid,
  recordGatewayPayment,
  updatePayment,
} from './order.payments.js';
export type {
  GatewayPaymentOutcome,
  Payer,
  PaymentProof,
  PaymentRecord,
  PaymentSession,
} from './order.payments.js';
export { allowManualPrepaidOrders, createOrder } from './order.place.js';
export type { PlacedOrderDto } from './order.place.js';
export {
  addInternalNote,
  getAdminOrder,
  getOrderViewCounts,
  listAdminOrders,
  resolveAttention,
  updateDeliveryCharge,
  updateOrderStatus,
} from './order.admin.js';
export type { AdminOrderPage } from './order.admin.js';
export { cancelMyOrder, requestReturn, resolveReturn } from './order.returns.js';
export {
  cancelGuestOrder,
  getCustomerOrder,
  getCustomerReceiptPdf,
  getGuestReceiptPdf,
  getOrderWithToken,
  getReceiptPdf,
  listCustomerOrders,
  requestGuestReturn,
} from './order.customer.js';
export type { CustomerOrderPage } from './order.customer.js';
