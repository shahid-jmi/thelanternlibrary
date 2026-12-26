import ConflictError from '../errors/ConflictError.js';
import type { Model, Types } from 'mongoose';

export const SLUG_MAX_LENGTH = 80;
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// "The Alchemist (Urdu Edition)!" → "the-alchemist-urdu-edition". Accents are
// dropped (é → e); anything that isn't a Latin letter or digit becomes a
// dash, so an Urdu-only string gives "" and the caller falls back.
export const slugify = (text: string): string =>
  text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/g, '');

// Any model with slug/oldSlugs fields (books, products). Typed loosely
// because Mongoose model types don't line up across different schemas.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SlugModel = Model<any>;

// The first free slug for `text`: "the-alchemist", then "the-alchemist-2",
// "-3"… A slug an item used to have counts as taken, so old links never
// start pointing at a different item.
export const uniqueSlug = async (
  model: SlugModel,
  text: string,
  fallback: string,
  excludeId?: Types.ObjectId | string
): Promise<string> => {
  const base = slugify(text) || fallback;
  for (let n = 1; ; n += 1) {
    const candidate = n === 1 ? base : `${base.slice(0, SLUG_MAX_LENGTH - 4)}-${n}`;
    const taken = await model
      .exists({
        $or: [{ slug: candidate }, { oldSlugs: candidate }],
        ...(excludeId ? { _id: { $ne: excludeId } } : {}),
      })
      .exec();
    if (!taken) return candidate;
  }
};

// When an item's English title changes, it moves to a slug for the new
// title and keeps the old one so links already shared still work. Returns
// the update to merge in, or nothing when the slug stays.
export const renamedSlug = async (
  model: SlugModel,
  existing: { _id: Types.ObjectId; slug?: string | null },
  newTitle: string,
  fallback: string
): Promise<{ slug?: string; $addToSet?: { oldSlugs: string } }> => {
  const base = slugify(newTitle) || fallback;
  if (existing.slug && (existing.slug === base || existing.slug.startsWith(`${base}-`))) {
    return {};
  }
  const slug = await uniqueSlug(model, newTitle, fallback, existing._id);
  return existing.slug ? { slug, $addToSet: { oldSlugs: existing.slug } } : { slug };
};

// Is this slug free for this item? Taken = another item's current or past
// slug (so old links never switch to a different item).
export const isSlugFree = async (
  model: SlugModel,
  slug: string,
  excludeId?: Types.ObjectId | string
): Promise<boolean> =>
  !(await model
    .exists({
      $or: [{ slug }, { oldSlugs: slug }],
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    })
    .exec());

// The slug change (if any) for an item being saved from the admin form:
// - an address typed by the admin wins (and must be free);
// - otherwise it follows the English title, but only when the title changed,
//   so a hand-picked address survives later edits.
// The old slug is kept either way, so links already shared still work.
export const slugUpdate = async (
  model: SlugModel,
  existing: { _id: Types.ObjectId; slug?: string | null },
  {
    requested,
    oldTitle,
    newTitle,
    fallback,
  }: { requested?: string; oldTitle: string; newTitle: string; fallback: string }
): Promise<{ slug?: string; $addToSet?: { oldSlugs: string } }> => {
  if (requested && requested !== existing.slug) {
    if (!(await isSlugFree(model, requested, existing._id))) throw slugTaken(requested);
    return existing.slug
      ? { slug: requested, $addToSet: { oldSlugs: existing.slug } }
      : { slug: requested };
  }
  if (requested || newTitle === oldTitle) return {};
  return renamedSlug(model, existing, newTitle, fallback);
};

export const slugTaken = (slug: string) =>
  new ConflictError('That web address is already used', [
    { path: 'slug', msg: `"${slug}" is already used by another item` },
  ]);

export const isObjectIdLike = (value: string): boolean => /^[a-f\d]{24}$/i.test(value);

// The filter for an item address: its ObjectId (old links), its slug, or a
// slug it used to have (so links shared before a rename keep working).
export const slugLookup = (key: string) => {
  if (isObjectIdLike(key)) return { _id: key };
  const slug = key.toLowerCase();
  // `$type: 'string'` lets MongoDB use the slug index, which is partial (it
  // only holds documents whose slug is a string); without it, every book
  // and product page scanned the whole collection.
  return { $or: [{ slug: { $eq: slug, $type: 'string' } }, { oldSlugs: slug }] };
};
