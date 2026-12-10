/**
 * Rounds existing book and product prices to whole rupees. The admin forms
 * and the import only accept whole rupees, but items saved before that rule
 * (or from the old seed data) can still hold paise, like ₹100.99. The site
 * shows prices rounded (₹101) while checkout charged the exact amount, so
 * the two disagreed.
 *
 *   npm run round-prices -- --dry-run   # report only, change nothing
 *   npm run round-prices
 *
 * Safe to re-run: whole-rupee prices are left alone. A crossed-out "was"
 * price that would no longer be higher than the price is cleared, so the
 * item simply stops showing as on sale. Past orders keep what was paid.
 */
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import Book from '../modules/books/book.model.js';
import Product from '../modules/products/product.model.js';

const dryRun = process.argv.includes('--dry-run');

type Priced = { _id: unknown; price: number; compareAtPrice?: number | null };

const round = async (label: string, model: typeof Book | typeof Product) => {
  const docs = await (model as typeof Book)
    .find({}, { price: 1, compareAtPrice: 1 })
    .lean<Priced[]>()
    .exec();
  const pending = docs.filter(
    (doc) =>
      !Number.isInteger(doc.price) ||
      (doc.compareAtPrice != null && !Number.isInteger(doc.compareAtPrice))
  );
  console.log(`${label}: ${pending.length} with paise in a price`);

  for (const doc of pending) {
    const price = Math.round(doc.price);
    let compareAtPrice = doc.compareAtPrice == null ? null : Math.round(doc.compareAtPrice);
    if (compareAtPrice !== null && compareAtPrice <= price) compareAtPrice = null;
    console.log(
      `  ${String(doc._id)}: ₹${doc.price} → ₹${price}` +
        (doc.compareAtPrice != null
          ? ` (was-price ₹${doc.compareAtPrice} → ${compareAtPrice === null ? 'cleared' : `₹${compareAtPrice}`})`
          : '')
    );
    if (!dryRun) {
      await (model as typeof Book)
        .updateOne({ _id: doc._id }, { $set: { price, compareAtPrice } })
        .exec();
    }
  }
};

const run = async () => {
  await connectDatabase();
  await round('Books', Book);
  await round('Products', Product);
  if (dryRun) console.log('Dry run: nothing was changed.');
};

run()
  .catch((error: unknown) => {
    console.error('Rounding prices failed', error);
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
