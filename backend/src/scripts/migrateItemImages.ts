/**
 * One-time move from the single `coverImage` on books and products to the
 * `images` list (up to 5, first = cover), making the small 480px copy for
 * each existing photo along the way.
 *
 *   npm run migrate-item-images -- --dry-run   # report only, change nothing
 *   npm run migrate-item-images
 *
 * Safe to re-run: documents that already have images are skipped.
 * - Photo in our R2 bucket → downloaded, small copy made and uploaded.
 * - Photo elsewhere (old external URL) → kept as-is, large URL doubles as thumb.
 * - Placeholder / no photo → empty list (the site shows the placeholder).
 */
import { Types } from 'mongoose';
import mongoose from 'mongoose';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import r2Client from '../config/r2.js';
import env from '../config/env.js';
import { PLACEHOLDER_COVER_URL } from '../common/services/cover-image.service.js';
import { uploadThumb } from '../common/services/item-images.service.js';

const dryRun = process.argv.includes('--dry-run');

const download = async (key: string): Promise<Buffer> => {
  const response = await r2Client.send(
    new GetObjectCommand({ Bucket: env.r2BucketName, Key: key })
  );
  if (!response.Body) throw new Error(`Empty R2 object: ${key}`);
  return Buffer.from(await response.Body.transformToByteArray());
};

const migrateCollection = async (name: 'books' | 'products', prefix: string) => {
  const collection = mongoose.connection.db!.collection(name);
  const pending = await collection
    .find({
      coverImage: { $exists: true },
      $or: [{ images: { $exists: false } }, { images: { $size: 0 } }],
    })
    .toArray();

  console.log(`\n${name}: ${pending.length} to migrate${dryRun ? ' (dry run)' : ''}`);
  let failed = 0;

  for (const doc of pending) {
    const label = (doc.title?.en ?? doc.name?.en ?? doc._id) as string;
    const cover = doc.coverImage as { url?: string; key?: string | null } | undefined;

    try {
      let images: object[] = [];
      if (cover?.url && cover.url !== PLACEHOLDER_COVER_URL) {
        let thumbUrl = cover.url;
        let thumbKey: string | null = null;
        if (cover.key && !dryRun) {
          const id = new Types.ObjectId().toString();
          ({ thumbUrl, thumbKey } = await uploadThumb(await download(cover.key), prefix, id));
        }
        images = [
          { _id: new Types.ObjectId(), url: cover.url, key: cover.key ?? null, thumbUrl, thumbKey },
        ];
      }

      if (!dryRun) {
        await collection.updateOne(
          { _id: doc._id },
          { $set: { images }, $unset: { coverImage: '' } }
        );
      }
      const what =
        images.length === 0 ? 'no photo' : cover?.key ? 'small copy made' : 'external URL kept';
      console.log(`  ✓ ${label} — ${what}`);
    } catch (error) {
      failed += 1;
      console.error(`  ✗ ${label}: ${error instanceof Error ? error.message : error}`);
    }
  }

  return failed;
};

const run = async (): Promise<void> => {
  await connectDatabase();
  try {
    const failed =
      (await migrateCollection('books', 'books')) +
      (await migrateCollection('products', 'products'));
    console.log(
      failed
        ? `\nDone with ${failed} failure(s) — fix and re-run; finished items are skipped.`
        : '\nMigration complete.'
    );
    if (failed) process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
};

run().catch((error: unknown) => {
  console.error(`Migration failed: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
});
