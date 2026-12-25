// Draws the corner art on the email cards (frontend/public/email/lanterns.png
// for account emails, ribbon.png for gift cards) in the style of chinar.png:
// cream line drawings at 40%, 380 × 300, shown at half size. Writes a PDF of
// each (plus a preview on the card's maroon); on a Mac, sips makes the PNGs:
//   node scripts/draw-email-art.mjs /tmp/art
//   sips -s format png /tmp/art/ribbon.pdf --out ../frontend/public/email/ribbon.png
import PDFDocument from 'pdfkit';
import { createWriteStream, mkdirSync } from 'node:fs';
import path from 'node:path';

const outDir = process.argv[2];
if (!outDir) throw new Error('Usage: node scripts/draw-email-art.mjs <output folder>');
mkdirSync(outDir, { recursive: true });
const CREAM = '#faf2e3';
const ALPHA = 0.4;

const lantern = (doc, x, y, scale, tilt) => {
  doc
    .save()
    .translate(x, y)
    .rotate(tilt, { origin: [32 * scale, 0] })
    .scale(scale);
  doc
    .lineWidth(2 / scale)
    .lineCap('round')
    .lineJoin('round')
    .strokeColor(CREAM)
    .strokeOpacity(ALPHA);
  doc.circle(32, 7, 3.5).stroke();
  for (const d of [
    'M32 10.5V16',
    'M20 27 32 16l12 11',
    'M21 27h22',
    'M32 27v34',
    'M23 44h18',
    'M20 61h24',
    'M25 61l-2.5 7h19L39 61',
    'M32 68v6',
  ])
    doc.path(d).stroke();
  doc.roundedRect(23, 27, 18, 34, 1.5).stroke();
  doc
    .path('M32 34c3 3.5 3 7 0 9.5-3-2.5-3-6 0-9.5z')
    .fillColor(CREAM)
    .fillOpacity(ALPHA * 0.9)
    .fill();
  doc.restore();
};

const ribbon = (doc) => {
  doc
    .save()
    .lineWidth(2)
    .lineCap('round')
    .lineJoin('round')
    .strokeColor(CREAM)
    .strokeOpacity(ALPHA);
  // A parcel's ribbon running off the card, tied in a bow.
  doc.path('M110 214 L180 214 M110 232 L184 232').stroke();
  doc.path('M362 214 L384 214 M358 232 L384 232').stroke();
  // Loops.
  doc.path('M262 218 C 236 176, 182 168, 186 204 C 190 236, 236 236, 262 222').stroke();
  doc.path('M200 206 C 214 202, 238 206, 256 216').stroke();
  doc.path('M280 218 C 306 176, 360 168, 356 204 C 352 236, 306 236, 280 222').stroke();
  doc.path('M342 206 C 328 202, 304 206, 286 216').stroke();
  // Knot.
  doc.roundedRect(259, 208, 24, 26, 6).stroke();
  // Tails, each a strip with a notched end.
  doc
    .path('M261 234 C 254 256, 244 274, 232 292 L 242 285 L 249 296 C 256 276, 263 256, 268 234')
    .stroke();
  doc
    .path('M274 234 C 280 256, 290 274, 304 294 L 312 284 L 324 290 C 306 270, 290 252, 282 234')
    .stroke();
  // A few glints.
  for (const [cx, cy, r] of [
    [150, 160, 3],
    [196, 128, 2],
    [322, 132, 2.5],
    [356, 168, 2],
  ]) {
    doc.path(`M${cx - r * 2} ${cy}h${r * 4}M${cx} ${cy - r * 2}v${r * 4}`).stroke();
  }
  doc.restore();
};

const draw = (doc, kind) => {
  if (kind === 'lantern') {
    lantern(doc, 240, 26, 2.3, 6);
    lantern(doc, 150, 120, 1.35, -5);
  } else ribbon(doc);
};

const write = (file, kind, background) => {
  const doc = new PDFDocument({ size: [380, 300], margin: 0 });
  doc.pipe(createWriteStream(path.join(outDir, file)));
  if (background) doc.rect(0, 0, 380, 300).fill(background);
  draw(doc, kind);
  doc.end();
};

for (const kind of ['lantern', 'ribbon']) {
  const name = kind === 'lantern' ? 'lanterns' : 'ribbon';
  write(`${name}.pdf`, kind);
  write(`${name}-preview.pdf`, kind, '#7a2418');
}
