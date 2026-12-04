/**
 * Gives every existing book and product a readable URL slug made from its
 * English title ("the-alchemist"). New items get one automatically; this is
 * for the ones created before slugs existed.
 *
 *   npm run backfill-slugs -- --dry-run   # report only, change nothing
 *   npm run backfill-slugs
 *
 * Safe to re-run: items that already have a slug are skipped. Old /book/<id>
 * links keep working either way.
 */
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import Book from '../modules/books/book.model.js';
import Product from '../modules/products/product.model.js';
import { uniqueSlug } from '../common/utils/slug.js';

const dryRun = process.argv.includes('--dry-run');

const backfill = async (
  label: string,
  model: Parameters<typeof uniqueSlug>[0],
  titleOf: (doc: Record<string, unknown>) => string,
  fallback: string
) => {
  const pending = await model
    .find({ $or: [{ slug: { $exists: false } }, { slug: null }, { slug: '' }] })
    .sort({ createdAt: 1 })
    .lean<Array<Record<string, unknown> & { _id: unknown }>>()
    .exec();
  console.log(`${label}: ${pending.length} without a slug`);

  for (const doc of pending) {
    // One at a time, so two items with the same title get -2, -3….
    const slug = await uniqueSlug(model, titleOf(doc), fallback);
    console.log(`  ${String(doc._id)} → ${slug}`);
    if (!dryRun) await model.updateOne({ _id: doc._id }, { $set: { slug } }).exec();
  }
};

const run = async () => {
  await connectDatabase();
  const english = (field: string) => (doc: Record<string, unknown>) =>
    ((doc[field] as { en?: string } | undefined)?.en ?? '').trim();
  await backfill('Books', Book as Parameters<typeof uniqueSlug>[0], english('title'), 'book');
  await backfill(
    'Products',
    Product as Parameters<typeof uniqueSlug>[0],
    english('name'),
    'item'
  );
  if (dryRun) console.log('Dry run: nothing was changed.');
};

run()
  .catch((error: unknown) => {
    console.error('Slug backfill failed', error);
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
