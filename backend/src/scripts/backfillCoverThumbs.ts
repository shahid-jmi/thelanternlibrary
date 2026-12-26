/**
 * Makes the extra sizes for photos saved before they existed:
 * - category covers and gallery photos: the small 480px copy;
 * - book and product photos: the small 480px copy where it is just the large
 *   one again, and the medium 800px copy (which none had before).
 *
 *   npm run backfill-cover-thumbs              # dry run: report only, change nothing
 *   npm run backfill-cover-thumbs -- --apply   # make the copies and save them
 *
 * - Dry run unless --apply is given.
 * - The originals are only read, never changed, moved or deleted.
 * - Safe to run twice: a copy that already exists is skipped, and each copy
 *   has a fixed name (<photo>-thumb.webp, <photo>-800.webp), so a run stopped
 *   half way just picks up where it left off.
 * - It prints the database and bucket it is about to use before anything else.
 * - Photos outside our R2 bucket (no key) and placeholders are left alone.
 *
 * Run it once per environment (dev, then prod) with that environment's .env.
 */
import mongoose, { type Types } from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { r2 } from '../config/r2.js';
import env from '../config/env.js';
import {
  coverThumbKeyFor,
  isPlaceholderCover,
  makeCoverThumb,
  putCoverWebp,
} from '../common/services/cover-image.service.js';
import { makeMedium, mediumKeyFor } from '../common/services/item-images.service.js';

const apply = process.argv.includes('--apply');

interface Photo {
  url?: string;
  key?: string | null;
  thumbUrl?: string | null;
  thumbKey?: string | null;
  mediumKey?: string | null;
}

const isOurs = (photo: Photo | null | undefined): photo is Photo & { key: string } =>
  Boolean(photo?.key) && !isPlaceholderCover(photo?.url);

/** Whether a saved photo still needs its small copy made. */
export const needsThumb = (photo: Photo | null | undefined): photo is Photo & { key: string } =>
  isOurs(photo) && !photo.thumbKey;

/** Whether a book or product photo still needs its medium copy made. */
export const needsMedium = (photo: Photo | null | undefined): photo is Photo & { key: string } =>
  isOurs(photo) && !photo.mediumKey;

/** Where this run reads and writes: database host and name, and bucket (no passwords). */
export const describeTarget = (mongoUri: string, bucket: string): string => {
  try {
    const url = new URL(mongoUri);
    // No name in the address: MongoDB's default database, "test".
    const database = url.pathname.replace(/^\//, '') || 'test';
    return `database ${database} on ${url.hostname}, bucket ${bucket}`;
  } catch {
    return `database (unreadable MONGO_URI), bucket ${bucket}`;
  }
};

const download = async (key: string): Promise<Buffer> => {
  const { client, sdk } = await r2();
  const response = await client.send(
    new sdk.GetObjectCommand({ Bucket: env.r2BucketName, Key: key })
  );
  if (!response.Body) throw new Error(`Empty R2 object: ${key}`);
  return Buffer.from(await response.Body.transformToByteArray());
};

/** Makes and uploads the medium copy from the large one. */
const makeMediumFor = async (key: string) => {
  const mediumKey = mediumKeyFor(key);
  const mediumUrl = await putCoverWebp(await makeMedium(await download(key)), mediumKey);
  return { mediumKey, mediumUrl };
};

/** Makes and uploads the small copy; returns what to save beside the photo. */
const makeThumbFor = async (key: string) => {
  const thumbKey = coverThumbKeyFor(key);
  const thumbUrl = await putCoverWebp(await makeCoverThumb(await download(key)), thumbKey);
  return { thumbKey, thumbUrl };
};

let made = 0;
let failed = 0;

const report = async (label: string, work: () => Promise<void>) => {
  try {
    if (apply) await work();
    made += 1;
    console.log(`  ${apply ? '✓' : '·'} ${label}`);
  } catch (error) {
    failed += 1;
    console.error(`  ✗ ${label}: ${error instanceof Error ? error.message : error}`);
  }
};

const labelOf = (doc: Record<string, unknown>): string => {
  const pick = (value: unknown) =>
    (value as { en?: string } | undefined)?.en ?? (typeof value === 'string' ? value : undefined);
  return pick(doc.name) ?? pick(doc.title) ?? pick(doc.caption) ?? String(doc._id);
};

/** One photo per document: categories' coverImage, gallery photos' image. */
const backfillSingle = async (collectionName: string, field: 'coverImage' | 'image') => {
  const collection = mongoose.connection.db!.collection(collectionName);
  const docs = await collection
    .find({
      [`${field}.key`]: { $nin: [null, ''] },
      $or: [{ [`${field}.thumbKey`]: null }, { [`${field}.thumbKey`]: { $exists: false } }],
    })
    .toArray();
  const pending = docs.filter((doc) => needsThumb(doc[field] as Photo));
  console.log(`\n${collectionName}: ${pending.length} photo(s) need a small copy`);

  for (const doc of pending) {
    const photo = doc[field] as Photo & { key: string };
    await report(labelOf(doc), async () => {
      const { thumbKey, thumbUrl } = await makeThumbFor(photo.key);
      // Only if the photo is still the same one and still has no small copy.
      await collection.updateOne(
        {
          _id: doc._id,
          [`${field}.key`]: photo.key,
          [`${field}.thumbKey`]: photo.thumbKey ?? null,
        },
        { $set: { [`${field}.thumbKey`]: thumbKey, [`${field}.thumbUrl`]: thumbUrl } }
      );
    });
  }
};

/** Books and products: each photo in `images` missing its small or medium copy. */
const backfillImages = async (collectionName: 'books' | 'products') => {
  const collection = mongoose.connection.db!.collection(collectionName);
  const docs = await collection
    .find({
      images: {
        $elemMatch: { key: { $nin: [null, ''] }, $or: [{ thumbKey: null }, { mediumKey: null }] },
      },
    })
    .toArray();
  type Image = Photo & { _id: Types.ObjectId; key: string };
  const images = docs.flatMap((doc) =>
    ((doc.images ?? []) as (Photo & { _id: Types.ObjectId })[])
      .filter((image): image is Image => isOurs(image))
      .map((image) => ({ doc, image }))
  );
  const thumbs = images.filter(({ image }) => needsThumb(image));
  const mediums = images.filter(({ image }) => needsMedium(image));
  console.log(
    `\n${collectionName}: ${thumbs.length} photo(s) need a small copy, ${mediums.length} a medium one`
  );

  for (const { doc, image } of thumbs) {
    await report(`${labelOf(doc)} (${image.key}) small`, async () => {
      const { thumbKey, thumbUrl } = await makeThumbFor(image.key);
      await collection.updateOne(
        {
          _id: doc._id,
          images: { $elemMatch: { _id: image._id, key: image.key, thumbKey: null } },
        },
        { $set: { 'images.$.thumbKey': thumbKey, 'images.$.thumbUrl': thumbUrl } }
      );
    });
  }
  for (const { doc, image } of mediums) {
    await report(`${labelOf(doc)} (${image.key}) medium`, async () => {
      const { mediumKey, mediumUrl } = await makeMediumFor(image.key);
      await collection.updateOne(
        {
          _id: doc._id,
          images: { $elemMatch: { _id: image._id, key: image.key, mediumKey: null } },
        },
        { $set: { 'images.$.mediumKey': mediumKey, 'images.$.mediumUrl': mediumUrl } }
      );
    });
  }
};

const main = async () => {
  console.log(
    apply
      ? 'Making small copies (originals are not changed).'
      : 'Dry run: nothing will change. Add --apply to make the copies.'
  );
  console.log(`Using ${describeTarget(env.mongoUri, env.r2BucketName)}.`);
  // Reads and updates documents only: no index builds, even on --apply.
  await connectDatabase({ manageIndexes: false });
  try {
    await backfillSingle('categories', 'coverImage');
    await backfillSingle('galleryphotos', 'image');
    await backfillImages('books');
    await backfillImages('products');
  } finally {
    await disconnectDatabase();
  }
  console.log(
    `\n${apply ? 'Made' : 'Would make'} ${made} cop${made === 1 ? 'y' : 'ies'}` +
      (failed ? `, ${failed} failed (run again to retry them)` : '') +
      '.'
  );
  if (failed) process.exitCode = 1;
};

if (process.argv[1]?.endsWith('backfillCoverThumbs.ts')) {
  void main();
}
