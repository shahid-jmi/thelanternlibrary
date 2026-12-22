import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import env from '../../config/env.js';
import type { StoreDetails } from '../settings/settings.model.js';
import type { AdminOrderDto } from './order.mapper.js';
import { countryName, HOME_COUNTRY } from './countries.js';

// EB Garamond, the site's typeface (OFL, see assets/fonts/OFL.txt). PDF's
// built-in fonts have no ₹ sign or minus sign. Resolved from this file so it
// works from both src/ (tests) and dist/ (npm start). On Lambda the code is one
// bundle, so the fonts are shipped next to it in <task root>/assets/fonts.
const fontFile = (name: string): string =>
  process.env.LAMBDA_TASK_ROOT
    ? path.join(process.env.LAMBDA_TASK_ROOT, 'assets', 'fonts', name)
    : fileURLToPath(new URL(`../../../assets/fonts/${name}`, import.meta.url));
const FONTS = {
  regular: fontFile('EBGaramond-Regular.ttf'),
  semibold: fontFile('EBGaramond-SemiBold.ttf'),
  italic: fontFile('EBGaramond-Italic.ttf'),
};

// The site's light theme (frontend/src/styles/theme.css), with the muted
// brown darkened a little so small print stays readable when printed.
const INK = '#2e1a08';
const EMBER = '#7a2418';
const GOLD = '#b8862b';
const MUTED = '#7a5a33';
const RULE = '#dccbaa';
const WASH = '#f6eedd';

const PAGE_WIDTH = 595.28;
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

// The lantern mark from the site's favicon (viewBox -3 1 70 70), drawn as
// vectors so it stays sharp at any zoom.
const drawLantern = (doc: Doc, x: number, y: number, size: number) => {
  doc.save();
  doc
    .translate(x, y)
    .scale(size / 70)
    .translate(3, -1);
  doc.lineWidth(3.5).lineCap('round').lineJoin('round').strokeColor(INK);
  doc.circle(32, 7.5, 3.5).stroke();
  doc.path('M32 11 L32 16 M20 27 L32 16 L44 27 M20 27 L44 27 M19 61 L45 61').stroke();
  doc.path('M24.5 61 L22 68.5 L42 68.5 L39.5 61').stroke();
  doc.roundedRect(22.5, 27, 19, 34, 2).stroke();
  doc.path('M32 33 C36.5 38 36.5 43 32 47 C27.5 43 27.5 38 32 33 Z').fill(GOLD);
  doc.restore();
};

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

const sectionLabel = (doc: Doc, text: string, x: number, y: number, width: number) => {
  doc
    .font('semibold')
    .fontSize(8)
    .fillColor(GOLD)
    .text(text.toUpperCase(), x, y, { width, characterSpacing: 1.4 });
};

// A receipt for a paid order. The shop isn't GST-registered, so this is
// deliberately not labelled a tax invoice and shows no tax lines.
export const buildReceiptPdf = (order: AdminOrderDto, store: StoreDetails): Promise<Buffer> =>
  new Promise((resolve, reject) => {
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
    drawBand(doc);
    doc.on('pageAdded', () => drawBand(doc));

    // Shop: lantern, name, address and contact.
    drawLantern(doc, LEFT - 4, 38, 58);
    doc
      .font('semibold')
      .fontSize(22)
      .fillColor(INK)
      .text(store.name, LEFT + 60, 44, { width: 240 });
    doc.font('regular').fontSize(9.5).fillColor(MUTED);
    if (store.address) doc.text(store.address, { width: 240 });
    const contact = [store.phone, store.email].filter(Boolean).join('  ·  ');
    if (contact) doc.text(contact, { width: 240 });
    const shopBottom = Math.max(doc.y, 100);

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
        `Gift card (${order.giftCardCode ?? ''})`,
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
    const footer = [siteHost(), store.email, store.phone].filter(Boolean).join('  ·  ');
    if (footer) {
      doc
        .font('regular')
        .fontSize(9)
        .fillColor(MUTED)
        .text(footer, LEFT, doc.y + 4, { width: WIDTH, align: 'center' });
    }

    doc.end();
  });
