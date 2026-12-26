import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { hashPassword } from '../common/utils/passwordHash.js';
import { Types } from 'mongoose';
import createApp from '../app.js';
import { clearUnsafeTrackingLinks, findUnsafeTrackingLinks } from '../scripts/findUnsafeLinks.js';
import { listenForTests } from './server.js';
import Admin from '../modules/admin-auth/admin.model.js';
import Book, { type BookLean } from '../modules/books/book.model.js';
import Category from '../modules/categories/category.model.js';
import Product, { type ProductLean } from '../modules/products/product.model.js';
import Order from '../modules/orders/order.model.js';
import Review from '../modules/reviews/review.model.js';
import StockMovement from '../modules/inventory/stockMovement.model.js';
import Counter from '../common/models/counter.js';
import StoreSettings from '../modules/settings/settings.model.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

const app = await listenForTests(createApp());

const SUPER_ADMIN = { email: 'super@test.com', password: 'super-secret-1' };
const REGULAR_ADMIN = { email: 'admin@test.com', password: 'admin-secret-1' };

let adminToken = '';
let superToken = '';
let alchemist: BookLean;
let hawking: BookLean;
let postcard: ProductLean;

const auth = (token = adminToken) => ({ Authorization: `Bearer ${token}` });

const customer = {
  customerName: 'Mehak',
  customerPhone: '+91-9876543210',
  customerEmail: 'reader@test.com',
  addressLine: 'House 12, Lane 3, Near the Shiva Temple',
  locality: 'Rajbagh',
  city: 'Srinagar',
  state: 'Jammu and Kashmir',
  pincode: '190001',
};

type Line = {
  itemType: 'book' | 'product';
  itemId: string;
  quantity: number;
  lineId?: string;
  personalization?: string;
};

const placeOrder = (items: Line[], overrides: Record<string, unknown> = {}) =>
  request(app)
    .post('/api/v1/orders')
    .send({ items, ...customer, ...overrides });

const bookLine = (book: BookLean, quantity = 1): Line => ({
  itemType: 'book',
  itemId: book._id.toString(),
  quantity,
});

const markPaid = (id: string, method = 'upi') =>
  request(app)
    .patch(`/api/v1/admin/orders/${id}/payment`)
    .set(auth())
    .send({ paymentStatus: 'paid', method });

const setStatus = (id: string, body: Record<string, unknown>) =>
  request(app).patch(`/api/v1/admin/orders/${id}/status`).set(auth()).send(body);

const stockOf = async (id: Types.ObjectId) => (await Book.findById(id).lean())?.stock;

beforeAll(async () => {
  await startTestDatabase();

  await Admin.create(
    {
      email: SUPER_ADMIN.email,
      passwordHash: await hashPassword(SUPER_ADMIN.password),
      role: 'super_admin',
      isActive: true,
    },
    {
      email: REGULAR_ADMIN.email,
      passwordHash: await hashPassword(REGULAR_ADMIN.password),
      role: 'admin',
      isActive: true,
    }
  );

  adminToken = (await request(app).post('/api/v1/admin/auth/login').send(REGULAR_ADMIN)).body
    .token as string;
  superToken = (await request(app).post('/api/v1/admin/auth/login').send(SUPER_ADMIN)).body
    .token as string;
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await Promise.all([
    Order.deleteMany({}),
    Review.deleteMany({}),
    Book.deleteMany({}),
    Product.deleteMany({}),
    Category.deleteMany({}),
    StockMovement.deleteMany({}),
    Counter.deleteMany({}),
    StoreSettings.deleteMany({}),
  ]);

  const cover = { url: 'https://covers.test.example.com/x.webp', key: null };
  const [a, h] = await Book.create(
    {
      title: { en: 'The Alchemist' },
      description: { en: 'A shepherd boy journeys to find treasure.' },
      author: 'Paulo Coelho',
      price: 400,
      genre: 'fiction',
      language: 'english',
      coverImage: cover,
      stock: 3,
    },
    {
      title: { en: 'A Brief History of Time' },
      description: { en: 'An exploration of cosmology.' },
      author: 'Stephen Hawking',
      price: 600,
      genre: 'science',
      language: 'english',
      coverImage: cover,
      // stock left untracked
    }
  );
  alchemist = a!.toObject() as unknown as BookLean;
  hawking = h!.toObject() as unknown as BookLean;

  const category = await Category.create({
    name: { en: 'Postcards' },
    slug: 'postcards',
    shippingClass: 'light',
  });
  const created = await Product.create({
    name: { en: 'Dal Lake Postcard' },
    description: { en: 'A postcard.' },
    category: category._id,
    price: 150,
    coverImage: cover,
    stock: 10,
  });
  postcard = created.toObject() as unknown as ProductLean;
});

describe('POST /api/v1/orders', () => {
  it('creates a multi-item order priced from the database with delivery', async () => {
    const response = await placeOrder([
      bookLine(alchemist, 2),
      { itemType: 'product', itemId: postcard._id.toString(), quantity: 1 },
    ]);

    expect(response.status).toBe(201);
    expect(response.body.orderNumber).toBe('LL-1001');
    expect(response.body.subtotal).toBe(950);
    // J&K is local; heaviest class is standard (50) + 1 item beyond the 2 included (20).
    expect(response.body.deliveryCharge).toBe(70);
    expect(response.body.total).toBe(1020);

    const stored = await Order.findOne({}).lean();
    expect(stored?.items).toHaveLength(2);
    expect(stored?.items[1]?.shippingClass).toBe('light');
    expect(stored?.status).toBe('placed');
    expect(stored?.paymentStatus).toBe('unpaid');
    // Stock is only taken once payment is recorded.
    expect(await stockOf(alchemist._id)).toBe(3);
  });

  it('still accepts the old single-book payload', async () => {
    const response = await request(app)
      .post('/api/v1/orders')
      .send({ book: alchemist._id.toString(), ...customer });

    expect(response.status).toBe(201);
    expect(response.body.items).toHaveLength(1);
    expect(response.body.items[0].title).toBe('The Alchemist');
  });

  it('merges duplicate lines for the same item', async () => {
    const response = await placeOrder([bookLine(alchemist), bookLine(alchemist)]);
    expect(response.status).toBe(201);
    expect(response.body.items).toHaveLength(1);
    expect(response.body.items[0].quantity).toBe(2);
  });

  it('gives free delivery above the threshold', async () => {
    const response = await placeOrder([bookLine(hawking, 3)]);
    expect(response.body.subtotal).toBe(1800);
    expect(response.body.deliveryCharge).toBe(0);
  });

  it('rejects more copies than are in stock', async () => {
    const response = await placeOrder([bookLine(alchemist, 4)]);
    expect(response.status).toBe(409);
    expect(response.body.details[0].msg).toBe('Only 3 left of The Alchemist');
    expect(await Order.countDocuments()).toBe(0);
  });

  it('rejects an item that does not exist or is hidden', async () => {
    await Book.updateOne({ _id: hawking._id }, { isAvailable: false });
    const response = await placeOrder([
      { itemType: 'book', itemId: new Types.ObjectId().toString(), quantity: 1 },
      bookLine(hawking),
    ]);
    expect(response.status).toBe(400);
    expect(response.body.details).toHaveLength(2);
  });

  it('rejects a pincode that is not a 6-digit number', async () => {
    const response = await placeOrder([bookLine(alchemist)], { pincode: '1900' });
    expect(response.status).toBe(400);
    expect(response.body.details[0].msg).toBe('Pincode must be a 6-digit number');
  });

  it('requires an email, for guests too', async () => {
    for (const customerEmail of [undefined, '']) {
      const response = await placeOrder([bookLine(alchemist)], { customerEmail });
      expect(response.status).toBe(400);
      expect(response.body.details[0].msg).toBe('Email is required');
    }
    const bad = await placeOrder([bookLine(alchemist)], { customerEmail: 'reader@test' });
    expect(bad.status).toBe(400);
  });
});

describe('POST /api/v1/orders/quote', () => {
  it('prices the cart and flags lines that cannot be ordered', async () => {
    const response = await request(app)
      .post('/api/v1/orders/quote')
      .send({ items: [bookLine(alchemist, 5), bookLine(hawking)], state: 'Delhi' });

    expect(response.status).toBe(200);
    expect(response.body.canOrder).toBe(false);
    expect(response.body.lines[0].problem).toBe('Only 3 left of The Alchemist');
    expect(response.body.subtotal).toBe(600);
    expect(response.body.deliveryRegion).toBe('domestic');
    expect(response.body.deliveryCharge).toBe(90);
    expect(response.body.freeDeliveryRemaining).toBe(900);
  });

  it('caps the combined quantity when one item is split across lines', async () => {
    // Hawking's stock isn't tracked, so only the per-item cap stops this.
    const split = await request(app)
      .post('/api/v1/orders/quote')
      .send({ items: [bookLine(hawking, 15), bookLine(hawking, 15)], state: 'Delhi' });
    expect(split.status).toBe(400);
    expect(split.body.details).toEqual([
      { path: 'items.1.quantity', msg: 'You can order at most 20 of one item' },
    ]);

    const placed = await placeOrder(Array.from({ length: 20 }, () => bookLine(hawking, 20)));
    expect(placed.status).toBe(400);

    const withinCap = await request(app)
      .post('/api/v1/orders/quote')
      .send({ items: [bookLine(hawking, 10), bookLine(hawking, 10)], state: 'Delhi' });
    expect(withinCap.status).toBe(200);
  });

  it('refuses more than 20 lines in one order', async () => {
    const response = await placeOrder(Array.from({ length: 21 }, () => bookLine(hawking)));
    expect(response.status).toBe(400);
    expect(response.body.details[0].msg).toBe('An order can have at most 20 different items');
  });
});

describe('personalization', () => {
  let letter: ProductLean;

  beforeEach(async () => {
    const letterDesk = await Category.create({ name: { en: 'Letter Desk' }, slug: 'letter-desk' });
    const created = await Product.create({
      name: { en: 'Handwritten Letter' },
      description: { en: 'A letter, written by hand.' },
      category: letterDesk._id,
      price: 300,
      personalizationEnabled: true,
      personalizationLabel: { en: 'Your letter', ur: 'آپ کا خط' },
      personalizationMaxLength: 20,
      stock: 1,
    });
    letter = created.toObject() as unknown as ProductLean;
  });

  const TOO_LONG = 'This message is far too long.';

  const messageLine = (personalization: string, lineId: string): Line => ({
    itemType: 'product',
    itemId: letter._id.toString(),
    quantity: 1,
    lineId,
    personalization,
  });

  it('tells the storefront which products take a message', async () => {
    const response = await request(app).get(`/api/v1/products/${letter._id.toString()}?lang=ur`);
    expect(response.body.personalization).toEqual({ label: 'آپ کا خط', maxLength: 20 });

    const plain = await request(app).get(`/api/v1/products/${postcard._id.toString()}`);
    expect(plain.body.personalization).toBeNull();
  });

  it('will not order a personalized product without a message, or with too long a one', async () => {
    await Product.updateOne({ _id: letter._id }, { stock: 5 });
    const response = await request(app)
      .post('/api/v1/orders/quote')
      .send({
        items: [
          { itemType: 'product', itemId: letter._id.toString(), quantity: 1 },
          messageLine(TOO_LONG, 'b'),
        ],
      });

    expect(response.body.canOrder).toBe(false);
    expect(response.body.lines[0].problem).toBe(
      'Add your message for Handwritten Letter before ordering'
    );
    expect(response.body.lines[1].problem).toBe(
      `Your message for Handwritten Letter is ${TOO_LONG.length} characters — the limit is 20`
    );
    expect(response.body.lines[1].lineId).toBe('b');

    const order = await placeOrder([messageLine(TOO_LONG, 'b')]);
    expect(order.status).toBe(400);
  });

  it('keeps two messages for the same product as two lines, checking stock across both', async () => {
    const quote = await request(app)
      .post('/api/v1/orders/quote')
      .send({ items: [messageLine('Eid Mubarak', 'a'), messageLine('Get well soon', 'b')] });

    expect(quote.body.lines).toHaveLength(2);
    // Only one in stock, so both are flagged.
    expect(quote.body.lines[0].problem).toBe('Only 1 left of Handwritten Letter');

    await Product.updateOne({ _id: letter._id }, { stock: 5 });
    const response = await placeOrder([
      messageLine('Eid Mubarak', 'a'),
      messageLine('Get well soon', 'b'),
    ]);
    expect(response.status).toBe(201);
    expect(response.body.items).toHaveLength(2);
    expect(response.body.items[0].hasPersonalization).toBe(true);

    const stored = await Order.findOne({}).lean();
    expect(stored?.items[1]?.personalization).toEqual({
      label: 'Your letter',
      message: 'Get well soon',
    });

    const admin = await request(app)
      .get(`/api/v1/admin/orders/${response.body._id as string}`)
      .set(auth());
    expect(admin.body.items[0].personalization.message).toBe('Eid Mubarak');
  });

  it('drops a message sent for a product that does not take one', async () => {
    const response = await placeOrder([
      {
        itemType: 'product',
        itemId: postcard._id.toString(),
        quantity: 1,
        lineId: 'x',
        personalization: 'Hello',
      },
      { itemType: 'product', itemId: postcard._id.toString(), quantity: 1 },
    ]);
    expect(response.status).toBe(201);
    expect(response.body.items).toHaveLength(1);
    expect(response.body.items[0].quantity).toBe(2);
    expect(response.body.items[0].hasPersonalization).toBe(false);
  });
});

describe('admin order list', () => {
  it('requires an admin token', async () => {
    const response = await request(app).get('/api/v1/admin/orders');
    expect(response.status).toBe(401);
  });

  it('pages, filters by view, and searches item titles', async () => {
    const first = await placeOrder([bookLine(alchemist)]);
    await placeOrder([bookLine(hawking)]);
    await markPaid(first.body._id);
    await setStatus(first.body._id, {
      status: 'shipped',
      courier: 'India Post',
      trackingNumber: 'EK1',
    });

    const all = await request(app).get('/api/v1/admin/orders').set(auth());
    expect(all.body.total).toBe(2);
    expect(all.body.orders[0].items[0].title).toBe('A Brief History of Time');

    const toShip = await request(app).get('/api/v1/admin/orders?view=to_ship').set(auth());
    expect(toShip.body.orders).toHaveLength(1);

    const search = await request(app).get('/api/v1/admin/orders?search=alchemist').set(auth());
    expect(search.body.orders).toHaveLength(1);
    expect(search.body.orders[0].status).toBe('shipped');

    const counts = await request(app).get('/api/v1/admin/orders/counts').set(auth());
    expect(counts.body).toMatchObject({ all: 2, to_ship: 1, shipped: 1, unpaid: 1 });
  });
});

describe('payment and stock', () => {
  it('takes stock when payment is recorded and logs who did it', async () => {
    const order = await placeOrder([bookLine(alchemist, 2), bookLine(hawking)]);
    const response = await markPaid(order.body._id);

    expect(response.status).toBe(200);
    expect(response.body.paymentStatus).toBe('paid');
    expect(response.body.items.map((i: { stockDeducted: boolean }) => i.stockDeducted)).toEqual([
      true,
      false,
    ]);
    expect(await stockOf(alchemist._id)).toBe(1);

    const movement = await StockMovement.findOne({ reason: 'order_paid' }).lean();
    expect(movement?.delta).toBe(-2);
    expect(movement?.byEmail).toBe(REGULAR_ADMIN.email);
  });

  it('requires a payment method', async () => {
    const order = await placeOrder([bookLine(alchemist)]);
    const response = await request(app)
      .patch(`/api/v1/admin/orders/${order.body._id}/payment`)
      .set(auth())
      .send({ paymentStatus: 'paid' });
    expect(response.status).toBe(400);
  });

  it('flags the order when there is no longer enough stock, and resolves after restocking', async () => {
    const first = await placeOrder([bookLine(alchemist, 3)]);
    const second = await placeOrder([bookLine(alchemist, 2)]);
    await markPaid(first.body._id);

    const paid = await markPaid(second.body._id);
    expect(paid.body.paymentStatus).toBe('paid');
    expect(paid.body.needsAttention).toBe(true);
    expect(paid.body.stockPending).toBe(true);
    expect(await stockOf(alchemist._id)).toBe(0);

    const tooEarly = await request(app)
      .post(`/api/v1/admin/orders/${second.body._id}/resolve`)
      .set(auth())
      .send({});
    expect(tooEarly.status).toBe(409);

    await request(app)
      .post(`/api/v1/admin/inventory/book/${alchemist._id.toString()}/adjustments`)
      .set(auth())
      .send({ mode: 'add', quantity: 5 });

    const resolved = await request(app)
      .post(`/api/v1/admin/orders/${second.body._id}/resolve`)
      .set(auth())
      .send({});
    expect(resolved.status).toBe(200);
    expect(resolved.body.needsAttention).toBe(false);
    expect(await stockOf(alchemist._id)).toBe(3);
  });

  it('puts stock back when a paid order is cancelled and asks for a refund', async () => {
    const order = await placeOrder([bookLine(alchemist, 2)]);
    await markPaid(order.body._id);

    const cancelled = await setStatus(order.body._id, { status: 'cancelled' });
    expect(cancelled.body.status).toBe('cancelled');
    expect(cancelled.body.needsAttention).toBe(true);
    expect(await stockOf(alchemist._id)).toBe(3);

    const refunded = await request(app)
      .patch(`/api/v1/admin/orders/${order.body._id}/payment`)
      .set(auth())
      .send({ paymentStatus: 'refunded' });
    expect(refunded.body.paymentStatus).toBe('refunded');
    expect(refunded.body.needsAttention).toBe(false);
  });

  it('puts stock back when a payment is reverted', async () => {
    const order = await placeOrder([bookLine(alchemist)]);
    await markPaid(order.body._id);
    const reverted = await request(app)
      .patch(`/api/v1/admin/orders/${order.body._id}/payment`)
      .set(auth())
      .send({ paymentStatus: 'unpaid' });
    expect(reverted.body.paymentStatus).toBe('unpaid');
    expect(await stockOf(alchemist._id)).toBe(3);
  });
});

describe('status changes', () => {
  it('will not ship an unpaid order', async () => {
    const order = await placeOrder([bookLine(alchemist)]);
    const response = await setStatus(order.body._id, {
      status: 'shipped',
      courier: 'DTDC',
      trackingNumber: 'D1',
    });
    expect(response.status).toBe(400);
    expect(response.body.details[0].path).toBe('status');
  });

  it('records courier details and the timeline when shipping', async () => {
    const order = await placeOrder([bookLine(alchemist)]);
    await markPaid(order.body._id);
    const response = await setStatus(order.body._id, {
      status: 'shipped',
      courier: 'India Post',
      trackingNumber: 'EK123456789IN',
    });

    expect(response.status).toBe(200);
    expect(response.body.shipment.courier).toBe('India Post');
    expect(response.body.shipment.shippedAt).toBeTruthy();
    expect(response.body.statusHistory.map((e: { status: string }) => e.status)).toEqual([
      'placed',
      'shipped',
    ]);
  });

  it('requires a courier and a tracking number when shipping', async () => {
    const order = await placeOrder([bookLine(alchemist)]);
    await markPaid(order.body._id);
    const noCourier = await setStatus(order.body._id, { status: 'shipped', trackingNumber: 'EK1' });
    expect(noCourier.status).toBe(400);
    const noTracking = await setStatus(order.body._id, {
      status: 'shipped',
      courier: 'India Post',
      trackingNumber: '  ',
    });
    expect(noTracking.status).toBe(400);
    expect(noTracking.body.details[0].path).toBe('trackingNumber');
  });

  it.each([
    'javascript:alert(document.cookie)',
    'JaVaScRiPt:alert(1)',
    ' javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'track.example.com/EK1',
    'https://',
  ])('refuses %j as a tracking link', async (trackingUrl) => {
    const order = await placeOrder([bookLine(alchemist)]);
    await markPaid(order.body._id);
    const response = await setStatus(order.body._id, {
      status: 'shipped',
      courier: 'India Post',
      trackingNumber: 'EK1',
      trackingUrl,
    });
    expect(response.status).toBe(400);
    expect(response.body.details[0].path).toBe('trackingUrl');
  });

  it('keeps an ordinary https tracking link', async () => {
    const order = await placeOrder([bookLine(alchemist)]);
    await markPaid(order.body._id);
    const response = await setStatus(order.body._id, {
      status: 'shipped',
      courier: 'India Post',
      trackingNumber: 'EK1',
      trackingUrl: 'https://www.indiapost.gov.in/track?id=EK1',
    });
    expect(response.status).toBe(200);
    expect(response.body.shipment.trackingUrl).toBe('https://www.indiapost.gov.in/track?id=EK1');
  });

  it('hides a bad link saved before the check, and the report script finds and clears it', async () => {
    const order = await placeOrder([bookLine(alchemist)]);
    await Order.updateOne(
      { _id: order.body._id },
      { $set: { 'shipment.trackingUrl': 'javascript:alert(1)' } }
    );

    const admin = await request(app).get(`/api/v1/admin/orders/${order.body._id}`).set(auth());
    expect(admin.body.shipment.trackingUrl).toBeNull();
    const guest = await request(app)
      .get(`/api/v1/orders/${order.body._id}`)
      .query({ token: order.body.accessToken });
    expect(guest.body.shipment.trackingUrl).toBeNull();

    const found = await findUnsafeTrackingLinks();
    expect(found).toEqual([
      {
        orderId: order.body._id,
        orderNumber: order.body.orderNumber,
        trackingUrl: 'javascript:alert(1)',
      },
    ]);
    expect(await clearUnsafeTrackingLinks(found)).toBe(1);
    const stored = await Order.findById(order.body._id).lean();
    expect(stored?.shipment.trackingUrl).toBeNull();
    expect(stored?.internalNotes.at(-1)?.text).toMatch(/Tracking link removed/);
    expect(await findUnsafeTrackingLinks()).toEqual([]);
  });

  it('rejects transitions that are not allowed', async () => {
    const order = await placeOrder([bookLine(alchemist)]);
    const response = await setStatus(order.body._id, { status: 'delivered' });
    expect(response.status).toBe(400);
  });

  it('lets the delivery charge change only before payment', async () => {
    const order = await placeOrder([bookLine(alchemist)]);
    const changed = await request(app)
      .patch(`/api/v1/admin/orders/${order.body._id}/delivery-charge`)
      .set(auth())
      .send({ deliveryCharge: 120 });
    expect(changed.body.total).toBe(520);

    await markPaid(order.body._id);
    const late = await request(app)
      .patch(`/api/v1/admin/orders/${order.body._id}/delivery-charge`)
      .set(auth())
      .send({ deliveryCharge: 10 });
    expect(late.status).toBe(400);
  });

  it('adds internal notes', async () => {
    const order = await placeOrder([bookLine(alchemist)]);
    const response = await request(app)
      .post(`/api/v1/admin/orders/${order.body._id}/notes`)
      .set(auth())
      .send({ text: 'Customer asked for gift wrap' });
    expect(response.status).toBe(201);
    expect(response.body.internalNotes[0].text).toBe('Customer asked for gift wrap');
  });
});

describe('receipts', () => {
  it('rejects a receipt for an unpaid order', async () => {
    const order = await placeOrder([bookLine(alchemist)]);
    const response = await request(app)
      .get(`/api/v1/admin/orders/${order.body._id}/receipt`)
      .set(auth());
    expect(response.status).toBe(400);
  });

  it('issues sequential receipt numbers once and reuses them', async () => {
    const first = await placeOrder([bookLine(alchemist)]);
    const second = await placeOrder([bookLine(hawking)]);
    await markPaid(first.body._id);
    await markPaid(second.body._id);

    const response = await request(app)
      .get(`/api/v1/admin/orders/${first.body._id}/receipt`)
      .set(auth());
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toBe('application/pdf');

    await request(app).get(`/api/v1/admin/orders/${second.body._id}/receipt`).set(auth());
    await request(app).get(`/api/v1/admin/orders/${first.body._id}/receipt`).set(auth());

    const [a, b] = await Promise.all([
      Order.findById(first.body._id).lean(),
      Order.findById(second.body._id).lean(),
    ]);
    expect(a?.receipt?.number).toMatch(/^LL\/\d{4}-\d{2}\/0001$/);
    expect(b?.receipt?.number).toMatch(/^LL\/\d{4}-\d{2}\/0002$/);
  });
});

describe('inventory', () => {
  it('adjusts stock and keeps a history', async () => {
    const path = `/api/v1/admin/inventory/book/${alchemist._id.toString()}`;
    await request(app).post(`${path}/adjustments`).set(auth()).send({ mode: 'add', quantity: 4 });
    const removed = await request(app)
      .post(`${path}/adjustments`)
      .set(auth())
      .send({ mode: 'remove', quantity: 2, note: 'Sold in shop' });
    expect(removed.body.stock).toBe(5);

    const tooMany = await request(app)
      .post(`${path}/adjustments`)
      .set(auth())
      .send({ mode: 'remove', quantity: 9 });
    expect(tooMany.status).toBe(409);

    const history = await request(app).get(`${path}/movements`).set(auth());
    expect(history.body.map((m: { reason: string }) => m.reason)).toEqual(['shop_sale', 'restock']);
  });

  it('starts tracking an untracked item when stock is added', async () => {
    const response = await request(app)
      .post(`/api/v1/admin/inventory/book/${hawking._id.toString()}/adjustments`)
      .set(auth())
      .send({ mode: 'add', quantity: 2 });
    expect(response.body.stock).toBe(2);
    expect(response.body.stockStatus).toBe('low_stock');
  });

  it('lists low and out-of-stock items', async () => {
    await Book.updateOne({ _id: alchemist._id }, { stock: 0 });
    const response = await request(app).get('/api/v1/admin/inventory?status=attention').set(auth());
    expect(response.body.items).toHaveLength(1);
    expect(response.body.total).toBe(1);
    expect(response.body.items[0].stockStatus).toBe('out_of_stock');
  });

  it('shows stock status on the public catalogue', async () => {
    await Book.updateOne({ _id: alchemist._id }, { stock: 1 });
    const response = await request(app).get(`/api/v1/books/${alchemist._id.toString()}`);
    expect(response.body.stockStatus).toBe('low_stock');
    expect(response.body.stockRemaining).toBe(1);
  });
});

describe('settings and dashboard', () => {
  it('only lets a super admin change delivery settings, and uses them for new orders', async () => {
    const current = await request(app).get('/api/v1/admin/settings').set(auth());
    const body = {
      ...current.body,
      delivery: { ...current.body.delivery, freeDeliveryThreshold: null },
    };

    const forbidden = await request(app).put('/api/v1/admin/settings').set(auth()).send(body);
    expect(forbidden.status).toBe(403);

    const saved = await request(app).put('/api/v1/admin/settings').set(auth(superToken)).send(body);
    expect(saved.status).toBe(200);

    const order = await placeOrder([bookLine(hawking, 3)]);
    // No free delivery now: local standard 50 + 1 extra item × 20.
    expect(order.body.deliveryCharge).toBe(70);
  });

  it('lets the admin save returns settings, and checks them', async () => {
    const current = (await request(app).get('/api/v1/admin/settings').set(auth(superToken))).body;
    const save = (returns: unknown) =>
      request(app)
        .put('/api/v1/admin/settings')
        .set(auth(superToken))
        .send({ ...current, returns });

    const saved = await save({ enabled: true, changeOfMind: false, windowDays: 10 });
    expect(saved.status).toBe(200);
    expect(saved.body.returns).toEqual({ enabled: true, changeOfMind: false, windowDays: 10 });
    const publicSettings = (await request(app).get('/api/v1/settings')).body;
    expect(publicSettings).toMatchObject({
      returns: { enabled: true, changeOfMind: false, windowDays: 10 },
      returnWindowDays: 10,
    });

    expect((await save({ enabled: true, changeOfMind: true, windowDays: 0 })).status).toBe(400);
    expect((await save({ enabled: true, changeOfMind: true, windowDays: 61 })).status).toBe(400);
  });

  it('offers express where the admin switched it on, and charges for it', async () => {
    const current = (await request(app).get('/api/v1/admin/settings').set(auth(superToken))).body;
    expect(current.delivery.express.local.enabled).toBe(false);
    const express = {
      local: { enabled: true, surcharge: 60, estimate: '1–2 business days' },
      domestic: { enabled: false, surcharge: 120, estimate: '2–4 business days' },
    };
    const saved = await request(app)
      .put('/api/v1/admin/settings')
      .set(auth(superToken))
      .send({ ...current, delivery: { ...current.delivery, express } });
    expect(saved.status).toBe(200);
    expect((await request(app).get('/api/v1/settings')).body.express).toEqual(express);

    // An older admin build saving without express leaves it as it was.
    const { express: _omit, ...deliveryWithoutExpress } = saved.body.delivery;
    await request(app)
      .put('/api/v1/admin/settings')
      .set(auth(superToken))
      .send({ ...saved.body, delivery: deliveryWithoutExpress })
      .expect(200);

    const quote = await request(app)
      .post('/api/v1/orders/quote')
      .send({
        items: [bookLine(alchemist, 1)],
        state: 'Jammu and Kashmir',
        deliverySpeed: 'express',
      });
    expect(quote.body).toMatchObject({
      deliverySpeed: 'express',
      deliveryCharge: 50 + 60,
      deliveryEstimate: '1–2 business days',
      express: { surcharge: 60, estimate: '1–2 business days' },
    });

    const order = await placeOrder([bookLine(alchemist, 1)], { deliverySpeed: 'express' });
    expect(order.status).toBe(201);
    expect(order.body).toMatchObject({ deliverySpeed: 'express', deliveryCharge: 110 });
    const stored = await Order.findById(order.body._id).lean();
    expect(stored?.deliverySpeed).toBe('express');

    // Not offered outside the local states.
    const elsewhere = await placeOrder([bookLine(alchemist, 1)], {
      deliverySpeed: 'express',
      state: 'Delhi',
    });
    expect(elsewhere.status).toBe(400);
    expect(elsewhere.body.details[0].path).toBe('deliverySpeed');
  });

  it('delivers abroad only once switched on, priced by zone', async () => {
    const abroad = {
      country: 'AE',
      state: 'Dubai',
      pincode: '',
      city: 'Dubai',
      customerPhone: '+971 50 123 4567',
      customerEmail: 'reader@test.com',
    };
    const quoteAbroad = (country: string, items = [bookLine(alchemist, 1)]) =>
      request(app).post('/api/v1/orders/quote').send({ items, country });

    // Off by default: no price, and the order is refused.
    const off = await quoteAbroad('AE');
    expect(off.body.deliveryCharge).toBeNull();
    expect(off.body.deliveryError).toContain("We don't deliver to United Arab Emirates");
    const refused = await placeOrder([bookLine(alchemist, 1)], abroad);
    expect(refused.status).toBe(400);
    expect(refused.body.details[0].path).toBe('country');
    expect((await request(app).get('/api/v1/settings')).body.international.countries).toEqual([]);

    const current = (await request(app).get('/api/v1/admin/settings').set(auth(superToken))).body;
    expect(current.international.blockedCountries).toContain('PK');
    const saved = await request(app)
      .put('/api/v1/admin/settings')
      .set(auth(superToken))
      .send({
        ...current,
        cod: { ...current.cod, enabled: true, localOnly: false },
        international: { ...current.international, enabled: true },
      });
    expect(saved.status).toBe(200);
    const publicCountries = (await request(app).get('/api/v1/settings')).body.international
      .countries;
    expect(publicCountries).toContain('AE');
    expect(publicCountries).not.toContain('PK');
    expect(publicCountries).not.toContain('IN');

    // Gulf zone, standard-class book: 1,400; no COD or express abroad.
    const quote = await quoteAbroad('AE');
    expect(quote.body).toMatchObject({
      deliveryRegion: 'international',
      deliveryZone: 'middle_east',
      deliveryCharge: 1400,
      deliveryEstimate: '7–12 business days',
      deliveryError: null,
      express: null,
      cod: { available: false, reason: 'Cash on delivery is only available within India' },
    });
    // Free at the zone's threshold (₹4,500).
    const free = await quoteAbroad('AE', [bookLine(hawking, 8)]);
    expect(free.body).toMatchObject({ deliveryCharge: 0, freeDelivery: true });

    // A blocked country is refused even though its zone is on.
    expect((await quoteAbroad('PK')).body.deliveryError).toContain('Pakistan');

    const order = await placeOrder([bookLine(alchemist, 1)], abroad);
    expect(order.status).toBe(201);
    const stored = await Order.findById(order.body._id).lean();
    expect(stored).toMatchObject({
      country: 'AE',
      state: 'Dubai',
      pincode: '',
      deliveryRegion: 'international',
      deliveryZone: 'middle_east',
      deliveryCharge: 1400,
    });

    // Abroad, a postal code is checked loosely; India still needs a state and pincode.
    const badPostal = await placeOrder([bookLine(alchemist, 1)], {
      ...abroad,
      pincode: '12#45',
    });
    expect(badPostal.status).toBe(400);
    const noState = await placeOrder([bookLine(alchemist, 1)], { state: 'Dubai' });
    expect(noState.status).toBe(400);
    expect(noState.body.details[0].path).toBe('state');
  });

  it('summarises orders, revenue, and stock', async () => {
    const order = await placeOrder([bookLine(alchemist)]);
    await placeOrder([bookLine(hawking)]);
    await markPaid(order.body._id);
    await Book.updateOne({ _id: hawking._id }, { stock: 0 });
    // One review per customer and item, so each needs its own customer.
    const review = (fields: Record<string, boolean> = {}) => ({
      itemType: 'book',
      item: alchemist._id,
      customer: new Types.ObjectId(),
      displayName: 'Reader',
      rating: 5,
      ...fields,
    });
    await Review.create(
      review({ isApproved: false }),
      review({ isApproved: false, isHidden: true }),
      review()
    );

    const response = await request(app).get('/api/v1/admin/dashboard').set(auth());
    expect(response.body.orders).toMatchObject({ toShip: 2, unpaid: 1, placedToday: 2 });
    expect(response.body.revenue.today).toBe(order.body.total);
    expect(response.body.stock.outOfStock).toBe(1);
    expect(response.body.reviews.toApprove).toBe(1);
  });
});
