import { maskGiftCardCodesInText } from '../gift-cards/giftCard.mask.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import env from '../../config/env.js';
import type { StoreDetails } from '../settings/settings.model.js';
import type { AdminOrderDto } from './order.mapper.js';
import { countryName, HOME_COUNTRY } from './countries.js';
import { contactEmailOf } from '../../common/constants/contact.js';

// EB Garamond, the site's typeface (OFL, see assets/fonts/OFL.txt). PDF's
// built-in fonts have no ₹ sign or minus sign. Resolved from this file so it
// works from both src/ (tests) and dist/ (npm start). On Lambda the code is one
// bundle, so the assets are shipped next to it in <task root>/assets.
const assetFile = (name: string): string =>
  process.env.LAMBDA_TASK_ROOT
    ? path.join(process.env.LAMBDA_TASK_ROOT, 'assets', name)
    : fileURLToPath(new URL(`../../../assets/${name}`, import.meta.url));
const FONTS = {
  regular: assetFile('fonts/EBGaramond-Regular.ttf'),
  semibold: assetFile('fonts/EBGaramond-SemiBold.ttf'),
  italic: assetFile('fonts/EBGaramond-Italic.ttf'),
};

// The site's full logo (frontend/src/assets/logo-full.webp) as a PNG on white,
// since PDFs can't hold WebP. It already spells out the shop's name.
const LOGO = { file: assetFile('logo.png'), width: 125, height: (125 * 360) / 559 };
const LOGO_NAME = 'The Lantern Library';

// The site's light theme (frontend/src/styles/theme.css), with the muted
// brown darkened a little so small print stays readable when printed.
const INK = '#2e1a08';
const EMBER = '#7a2418';
const GOLD = '#b8862b';
const MUTED = '#7a5a33';
const RULE = '#dccbaa';
const WASH = '#f6eedd';

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
// The policy pages' "printed frame" (frontend PolicyLayout.tsx): a hairline in
// the site's accent, set in from the paper's edge, with a sprig in each corner.
const FRAME_INSET = 18;
// The accent (#866512) at the site's 50% and 35–40%, mixed onto white rather
// than drawn see-through: solid colours print the same everywhere.
const FRAME_RULE = '#c2b288';
const FRAME_SPRIG = '#cfc1a0';
const CORNER_SIZE = 48;
const LEFT = 50;
const RIGHT = 545;
const WIDTH = RIGHT - LEFT;
const PAGE_BOTTOM = 780;

// Items table columns.
const COL = {
  item: { x: LEFT, width: 270 },
  qty: { x: 330, width: 40 },
  price: { x: 380, width: 75 },
  amount: { x: 465, width: RIGHT - 465 },
};

const formatRupees = (amount: number): string => `₹${Math.round(amount).toLocaleString('en-IN')}`;

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  upi: 'UPI',
  bank_transfer: 'Bank transfer',
  cash: 'Cash',
  card: 'Card',
  gift_card: 'Gift card',
  online: 'Paid online',
  other: 'Other',
};

const formatDate = (date: Date): string =>
  date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });

const siteHost = (): string => {
  try {
    return new URL(env.frontendUrl).host.replace(/^www\./, '');
  } catch {
    return '';
  }
};

type Doc = PDFKit.PDFDocument;

// A gold hairline with a small diamond in the middle.
const drawDivider = (doc: Doc, y: number, from = LEFT, to = RIGHT) => {
  const mid = (from + to) / 2;
  doc.save().lineWidth(0.6).strokeColor(GOLD);
  doc
    .moveTo(from, y)
    .lineTo(mid - 7, y)
    .stroke();
  doc
    .moveTo(mid + 7, y)
    .lineTo(to, y)
    .stroke();
  doc
    .moveTo(mid, y - 3.5)
    .lineTo(mid + 3.5, y)
    .lineTo(mid, y + 3.5)
    .lineTo(mid - 3.5, y)
    .closePath()
    .fill(GOLD);
  doc.restore();
};

const drawBand = (doc: Doc) => {
  doc.save().rect(0, 0, PAGE_WIDTH, 8).fill(EMBER).restore();
};

// The site's BotanicalCorner (frontend Botanicals.tsx), on a 120 × 120 grid.
const SPRIG_PATHS = [
  'M8 116C26 92 40 66 46 34',
  'M14 104q-12-4-16-16 13 1 16 16z',
  'M22 88q14-2 20-14-15-3-20 14z',
  'M30 72q-13-3-17-15 13 0 17 15z',
  'M37 56q13-1 18-13-14-3-18 13z',
  'M43 40q-11-3-14-14 12 0 14 14z',
];

// One sprig in a CORNER_SIZE box at (x, y), turned and mirrored as the
// website turns its four.
const drawSprig = (doc: Doc, x: number, y: number, rotation: number, flip: boolean) => {
  const scale = CORNER_SIZE / 120;
  doc.save();
  doc.translate(x + CORNER_SIZE / 2, y + CORNER_SIZE / 2);
  doc.rotate(rotation);
  doc.scale(flip ? -scale : scale, scale);
  doc.translate(-60, -60);
  doc.lineWidth(1.5).lineCap('round').lineJoin('round').strokeColor(FRAME_SPRIG);
  for (const d of SPRIG_PATHS) doc.path(d).stroke();
  doc.circle(47, 26, 2.5).stroke();
  doc.circle(52, 17, 2).stroke();
  doc.restore();
};

const drawFrame = (doc: Doc) => {
  const inset = FRAME_INSET;
  doc
    .save()
    .lineWidth(0.6)
    .strokeColor(FRAME_RULE)
    .rect(inset, inset, PAGE_WIDTH - inset * 2, PAGE_HEIGHT - inset * 2)
    .stroke()
    .restore();
  // Each sprig sits a little over the corner of the rule, as on the site.
  const near = inset - 5;
  const far = PAGE_WIDTH - inset + 5 - CORNER_SIZE;
  const bottom = PAGE_HEIGHT - inset + 5 - CORNER_SIZE;
  drawSprig(doc, near, near, 90, false);
  drawSprig(doc, far, near, -90, true);
  drawSprig(doc, near, bottom, 90, true);
  drawSprig(doc, far, bottom, -90, false);
};

const decoratePage = (doc: Doc) => {
  drawBand(doc);
  drawFrame(doc);
};

const sectionLabel = (doc: Doc, text: string, x: number, y: number, width: number) => {
  doc
    .font('semibold')
    .fontSize(8)
    .fillColor(GOLD)
    .text(text.toUpperCase(), x, y, { width, characterSpacing: 1.4 });
};

// A receipt for a paid order. The shop isn't GST-registered, so this is
// deliberately not labelled a tax invoice and shows no tax lines.
export const buildReceiptPdf = async (
  order: AdminOrderDto,
  store: StoreDetails
): Promise<Buffer> => {
  // pdfkit loads with the first receipt, not at cold start.
  const { default: PDFDocument } = await import('pdfkit');
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: LEFT,
      info: { Title: `Receipt ${order.receiptNumber ?? order.orderNumber}`, Author: store.name },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.registerFont('regular', FONTS.regular);
    doc.registerFont('semibold', FONTS.semibold);
    doc.registerFont('italic', FONTS.italic);
    decoratePage(doc);
    doc.on('pageAdded', () => decoratePage(doc));

    // Shop: logo, address and contact.
    doc.image(LOGO.file, LEFT, 30, { width: LOGO.width });
    doc.x = LEFT;
    doc.y = 30 + LOGO.height + 8;
    // Only when settings name the shop differently from the logo.
    if (store.name.trim().toLowerCase() !== LOGO_NAME.toLowerCase()) {
      doc.font('semibold').fontSize(12).fillColor(INK).text(store.name, { width: 260 });
    }
    doc.font('regular').fontSize(9.5).fillColor(MUTED);
    if (store.address) doc.text(store.address, { width: 260 });
    const contact = [store.phone, contactEmailOf(store)].filter(Boolean).join('  ·  ');
    if (contact) doc.text(contact, { width: 260 });
    const shopBottom = doc.y;

    // Receipt details, top right.
    doc
      .font('italic')
      .fontSize(30)
      .fillColor(EMBER)
      .text('Receipt', 345, 34, { width: RIGHT - 345, align: 'right' });
    let metaY = doc.y + 4;
    const meta = (label: string, value: string) => {
      doc
        .font('regular')
        .fontSize(9)
        .fillColor(MUTED)
        .text(label, 360, metaY + 1, { width: 85 });
      doc
        .font('semibold')
        .fontSize(10)
        .fillColor(INK)
        .text(value, 440, metaY, { width: RIGHT - 440, align: 'right' });
      metaY += 15;
    };
    meta('Receipt no.', order.receiptNumber ?? '–');
    meta('Order no.', order.orderNumber);
    meta('Order date', formatDate(order.createdAt));
    if (order.paidAt) meta('Paid on', formatDate(order.paidAt));

    let y = Math.max(shopBottom, metaY) + 16;
    drawDivider(doc, y);
    y += 22;

    // Who it went to, and how it was paid and sent.
    const half = WIDTH / 2 - 15;
    const rightX = LEFT + WIDTH / 2 + 15;
    sectionLabel(doc, 'Deliver to', LEFT, y, half);
    doc
      .font('semibold')
      .fontSize(11)
      .fillColor(INK)
      .text(order.customerName, LEFT, y + 15, { width: half });
    doc.font('regular').fontSize(10).fillColor(INK);
    const addressLines = [
      order.addressLine,
      `${order.locality}, ${order.city}`,
      [order.state, order.pincode].filter(Boolean).join(' – '),
      order.country !== HOME_COUNTRY ? countryName(order.country) : '',
      order.customerAltPhone
        ? `${order.customerPhone} / ${order.customerAltPhone}`
        : order.customerPhone,
      order.customerEmail ?? '',
    ].filter(Boolean);
    for (const line of addressLines) doc.text(line, { width: half });
    const leftBottom = doc.y;

    sectionLabel(doc, 'Payment', rightX, y, half);
    doc
      .font('regular')
      .fontSize(10)
      .fillColor(INK)
      .text(
        order.paymentMethod
          ? (PAYMENT_METHOD_LABELS[order.paymentMethod] ?? order.paymentMethod)
          : 'Paid',
        rightX,
        y + 15,
        { width: half }
      );
    doc.moveDown(0.8);
    sectionLabel(doc, 'Delivery', rightX, doc.y, half);
    doc.moveDown(0.3);
    const speed = order.deliverySpeed === 'express' ? 'Express' : 'Standard';
    doc
      .font('regular')
      .fontSize(10)
      .fillColor(INK)
      .text(
        order.deliveryEstimate ? `${speed} · ${order.deliveryEstimate}` : speed,
        rightX,
        doc.y,
        {
          width: half,
        }
      );
    if (order.giftWrap) doc.text('Gift wrapped', { width: half });

    y = Math.max(leftBottom, doc.y) + 26;

    // Items.
    const tableHeader = (top: number) => {
      doc.font('semibold').fontSize(8).fillColor(MUTED);
      const head = (text: string, col: { x: number; width: number }, align: 'left' | 'right') =>
        doc.text(text.toUpperCase(), col.x, top, {
          width: col.width,
          align,
          characterSpacing: 1.2,
        });
      head('Item', COL.item, 'left');
      head('Qty', COL.qty, 'right');
      head('Price', COL.price, 'right');
      head('Amount', COL.amount, 'right');
      doc
        .save()
        .lineWidth(0.8)
        .strokeColor(INK)
        .moveTo(LEFT, top + 14)
        .lineTo(RIGHT, top + 14)
        .stroke()
        .restore();
      return top + 24;
    };

    y = tableHeader(y);
    order.items.forEach((item, index) => {
      const personal = item.personalization
        ? `Personalized${item.personalization.label ? ` (${item.personalization.label})` : ''}: “${item.personalization.message}”`
        : '';
      doc.font('regular').fontSize(11);
      let rowHeight = doc.heightOfString(item.title, { width: COL.item.width });
      if (item.subtitle) {
        doc.font('italic').fontSize(9.5);
        rowHeight += doc.heightOfString(item.subtitle, { width: COL.item.width }) + 1;
      }
      if (personal) {
        doc.font('italic').fontSize(9);
        rowHeight += doc.heightOfString(personal, { width: COL.item.width }) + 3;
      }
      rowHeight += 14;

      if (y + rowHeight > PAGE_BOTTOM) {
        doc.addPage();
        y = tableHeader(50);
      }

      doc
        .font('regular')
        .fontSize(11)
        .fillColor(INK)
        .text(item.title, COL.item.x, y, { width: COL.item.width });
      if (item.subtitle) {
        doc
          .font('italic')
          .fontSize(9.5)
          .fillColor(MUTED)
          .text(item.subtitle, { width: COL.item.width });
      }
      if (personal) {
        doc.moveDown(0.2);
        doc.font('italic').fontSize(9).fillColor(MUTED).text(personal, { width: COL.item.width });
      }
      doc.font('regular').fontSize(11).fillColor(INK);
      doc.text(String(item.quantity), COL.qty.x, y, { width: COL.qty.width, align: 'right' });
      doc.text(formatRupees(item.unitPrice), COL.price.x, y, {
        width: COL.price.width,
        align: 'right',
      });
      doc.text(formatRupees(item.lineTotal), COL.amount.x, y, {
        width: COL.amount.width,
        align: 'right',
      });
      y += rowHeight;
      if (index < order.items.length - 1) {
        doc
          .save()
          .lineWidth(0.5)
          .strokeColor(RULE)
          .moveTo(LEFT, y - 7)
          .lineTo(RIGHT, y - 7)
          .stroke()
          .restore();
      }
    });

    // Totals, right-aligned under the amounts.
    const rows: Array<[string, string]> = [['Subtotal', formatRupees(order.subtotal)]];
    if (order.discount > 0) {
      rows.push([
        order.couponCode ? `Discount (${order.couponCode})` : 'Discount',
        `− ${formatRupees(order.discount)}`,
      ]);
    }
    rows.push([
      order.deliverySpeed === 'express' ? 'Express delivery' : 'Delivery',
      order.deliveryCharge === 0 ? 'Free' : formatRupees(order.deliveryCharge),
    ]);
    if (order.codFee > 0) rows.push(['Cash on delivery fee', formatRupees(order.codFee)]);
    if (order.giftWrapFee > 0) rows.push(['Gift wrap', formatRupees(order.giftWrapFee)]);
    if (order.giftCardAmount > 0) {
      rows.push([
        // Receipts get forwarded: the code is shortened, as in the admin.
        `Gift card (${maskGiftCardCodesInText(order.giftCardCode ?? '')})`,
        `− ${formatRupees(order.giftCardAmount)}`,
      ]);
    }

    if (y + rows.length * 18 + 140 > PAGE_BOTTOM) {
      doc.addPage();
      y = 50;
    }
    doc
      .save()
      .lineWidth(0.8)
      .strokeColor(INK)
      .moveTo(LEFT, y - 4)
      .lineTo(RIGHT, y - 4)
      .stroke()
      .restore();
    y += 8;
    const totalsX = 300;
    for (const [label, amount] of rows) {
      doc.font('regular').fontSize(10.5).fillColor(MUTED);
      doc.text(label, totalsX, y, {
        width: COL.price.x + COL.price.width - totalsX,
        align: 'right',
      });
      doc.fillColor(INK).text(amount, COL.amount.x, y, { width: COL.amount.width, align: 'right' });
      y += 18;
    }
    y += 4;
    doc
      .save()
      .rect(totalsX + 20, y - 7, RIGHT - totalsX - 20, 30)
      .fill(WASH)
      .restore();
    doc
      .font('semibold')
      .fontSize(12.5)
      .fillColor(INK)
      .text('Total paid', totalsX, y + 1, {
        width: COL.price.x + COL.price.width - totalsX,
        align: 'right',
      });
    doc
      .font('semibold')
      .fontSize(14)
      .fillColor(EMBER)
      .text(formatRupees(order.total), COL.amount.x, y, {
        width: COL.amount.width - 8,
        align: 'right',
      });
    y += 60;

    // Sign-off.
    drawDivider(doc, y, LEFT + WIDTH / 2 - 60, LEFT + WIDTH / 2 + 60);
    doc
      .font('italic')
      .fontSize(13)
      .fillColor(INK)
      .text('Thank you for your order — happy reading.', LEFT, y + 14, {
        width: WIDTH,
        align: 'center',
      });
    const footer = [siteHost(), contactEmailOf(store), store.phone].filter(Boolean).join('  ·  ');
    if (footer) {
      doc
        .font('regular')
        .fontSize(9)
        .fillColor(MUTED)
        .text(footer, LEFT, doc.y + 4, { width: WIDTH, align: 'center' });
    }

    doc.end();
  });
};
