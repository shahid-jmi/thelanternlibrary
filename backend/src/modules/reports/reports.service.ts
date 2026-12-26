import Order, { type OrderLean } from '../orders/order.model.js';
import { normalizeOrder } from '../orders/order.mapper.js';
import { loadAllCatalogItems } from '../catalog/catalog.service.js';
import { getSettings } from '../settings/settings.service.js';
import { getStockInfo } from '../../common/utils/stock.js';
import { toCsv } from '../../common/utils/csv.js';
import { assertBytesFit, assertRowsFit } from '../../common/utils/exportLimits.js';

// Dates are the shop's (India), whatever the server's own time zone.
const SHOP_TIME_ZONE = 'Asia/Kolkata';
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export type GroupBy = 'day' | 'month';

/** "2026-12-01" → the instant that day starts in India. */
export const startOfShopDay = (day: string): Date =>
  new Date(Date.parse(`${day}T00:00:00Z`) - IST_OFFSET_MS);

/** The shop-local day ("2026-12-01") or month ("2026-12") of an instant. */
export const periodOf = (date: Date, groupBy: GroupBy): string => {
  const local = new Date(date.getTime() + IST_OFFSET_MS).toISOString();
  return groupBy === 'month' ? local.slice(0, 7) : local.slice(0, 10);
};

// Every day or month in [from, to], so quiet days still show as 0.
const periodsBetween = (from: string, to: string, groupBy: GroupBy): string[] => {
  const periods: string[] = [];
  const cursor = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (cursor <= end) {
    const key =
      groupBy === 'month' ? cursor.toISOString().slice(0, 7) : cursor.toISOString().slice(0, 10);
    if (periods.at(-1) !== key) periods.push(key);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return periods;
};

export interface SalesReport {
  from: string;
  to: string;
  groupBy: GroupBy;
  totals: {
    orders: number;
    revenue: number;
    itemsSold: number;
    averageOrder: number;
    discounts: number;
    delivery: number;
  };
  series: Array<{ period: string; orders: number; revenue: number }>;
  bestSellers: Array<{ itemType: string; title: string; quantity: number; revenue: number }>;
}

// Paid orders by the day they were paid (refunded ones don't count): what
// actually came in. `to` is inclusive.
export const salesReport = async (
  from: string,
  to: string,
  groupBy: GroupBy
): Promise<SalesReport> => {
  const start = startOfShopDay(from);
  const end = new Date(startOfShopDay(to).getTime() + 24 * 60 * 60 * 1000);
  const paidInRange = { paymentStatus: 'paid', paidAt: { $gte: start, $lt: end } };
  assertRowsFit(
    await Order.countDocuments(paidInRange).exec(),
    'paid orders',
    'Pick a shorter range.'
  );
  const orders = (await Order.find(paidInRange).lean<OrderLean[]>().exec()).map((order) =>
    normalizeOrder(order)
  );

  const series = new Map(
    periodsBetween(from, to, groupBy).map((p) => [p, { orders: 0, revenue: 0 }])
  );
  const sellers = new Map<
    string,
    { itemType: string; title: string; quantity: number; revenue: number }
  >();
  const totals = { orders: 0, revenue: 0, itemsSold: 0, discounts: 0, delivery: 0 };

  for (const order of orders) {
    totals.orders += 1;
    totals.revenue += order.total;
    totals.discounts += order.discount ?? 0;
    totals.delivery += order.deliveryCharge ?? 0;
    const bucket = series.get(periodOf(order.paidAt!, groupBy));
    if (bucket) {
      bucket.orders += 1;
      bucket.revenue += order.total;
    }
    for (const item of order.items) {
      totals.itemsSold += item.quantity;
      const key = `${item.itemType}:${item.item.toString()}`;
      const seller = sellers.get(key) ?? {
        itemType: item.itemType,
        title: item.title,
        quantity: 0,
        revenue: 0,
      };
      seller.quantity += item.quantity;
      seller.revenue += item.lineTotal;
      sellers.set(key, seller);
    }
  }

  return {
    from,
    to,
    groupBy,
    totals: {
      ...totals,
      averageOrder: totals.orders ? Math.round(totals.revenue / totals.orders) : 0,
    },
    series: [...series.entries()].map(([period, value]) => ({ period, ...value })),
    bestSellers: [...sellers.values()]
      .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
      .slice(0, 10),
  };
};

const shopDateTime = (date: Date | null | undefined): string =>
  date
    ? new Intl.DateTimeFormat('en-CA', {
        timeZone: SHOP_TIME_ZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
        .format(date)
        .replace(',', '')
    : '';

// Every order placed in [from, to], one row each, for accounting.
export const ordersCsv = async (from: string, to: string): Promise<string> => {
  const start = startOfShopDay(from);
  const end = new Date(startOfShopDay(to).getTime() + 24 * 60 * 60 * 1000);
  const placedInRange = { createdAt: { $gte: start, $lt: end } };
  assertRowsFit(
    await Order.countDocuments(placedInRange).exec(),
    'orders',
    'Pick a shorter range, for example one month.'
  );
  const orders = (
    await Order.find(placedInRange).sort({ createdAt: 1 }).lean<OrderLean[]>().exec()
  ).map((order) => normalizeOrder(order));

  const header = [
    'order_number',
    'placed_at',
    'status',
    'payment_status',
    'payment_method',
    'payment_plan',
    'paid_at',
    'customer_name',
    'phone',
    'email',
    'city',
    'state',
    'pincode',
    'country',
    'items',
    'item_count',
    'subtotal',
    'discount',
    'coupon',
    'delivery',
    'delivery_speed',
    'cod_fee',
    'gift_wrap_fee',
    'total',
  ];
  const rows = orders.map((order) => [
    order.orderNumber,
    shopDateTime(order.createdAt),
    order.status,
    order.paymentStatus,
    order.paymentMethod ?? '',
    order.paymentPlan ?? 'prepaid',
    shopDateTime(order.paidAt),
    order.customerName,
    order.customerPhone,
    order.customerEmail ?? '',
    order.city,
    order.state,
    order.pincode,
    order.country ?? 'IN',
    order.items.map((item) => `${item.quantity} x ${item.title}`).join('; '),
    order.items.reduce((sum, item) => sum + item.quantity, 0),
    order.subtotal,
    order.discount ?? 0,
    order.couponCode ?? '',
    order.deliveryCharge ?? 0,
    order.deliverySpeed ?? 'standard',
    order.codFee ?? 0,
    order.giftWrapFee ?? 0,
    order.total,
  ]);
  return assertBytesFit(
    toCsv([header, ...rows], { bom: true }),
    'Pick a shorter range, for example one month.'
  );
};

// Every book and product with its stock, for a stock-take.
export const stockCsv = async (): Promise<string> => {
  const [items, settings] = await Promise.all([loadAllCatalogItems(), getSettings()]);
  const threshold = settings.inventory.defaultLowStockThreshold;
  const rows = items.map((item) => [
    item.itemType,
    item.title,
    item.subtitle,
    item.price,
    item.stock === null ? 'not tracked' : item.stock,
    item.lowStockThreshold ?? threshold,
    getStockInfo(item, threshold).status,
    item.isAvailable ? 'yes' : 'no',
  ]);
  return assertBytesFit(
    toCsv(
      [
        [
          'type',
          'title',
          'author_or_category',
          'price',
          'stock',
          'low_stock_level',
          'status',
          'available',
        ],
        ...rows,
      ],
      { bom: true }
    ),
    'Please contact support: the stock list has outgrown a single file.'
  );
};
