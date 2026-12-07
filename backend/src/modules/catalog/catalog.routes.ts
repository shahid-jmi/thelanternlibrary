import express, { type Request, type Response, type Router } from 'express';
import { z } from 'zod';
import asyncHandler from '../../common/utils/asyncHandler.js';
import validate from '../../common/middleware/validate.js';
import { TRANSLATION_LANGUAGES } from '../../common/constants/languages.js';
import Book, { type BookLean } from '../books/book.model.js';
import Product, { type ProductLean } from '../products/product.model.js';
import { toPublicBookDto, type PublicBookDto } from '../books/book.mapper.js';
import { toPublicProductDto, type PublicProductDto } from '../products/product.mapper.js';
import { getDefaultLowStockThreshold } from '../settings/settings.service.js';

export const MAX_LOOKUP_ITEMS = 12;

// "book:<id>,product:<id>,…" — a short list of items the browser remembers
// (recently viewed), to show with today's price and stock.
const itemsParam = z
  .string()
  .trim()
  .max(MAX_LOOKUP_ITEMS * 40)
  .transform((value) => value.split(',').filter(Boolean))
  .pipe(
    z
      .array(z.string().regex(/^(book|product):[a-f\d]{24}$/i, 'Use book:<id> or product:<id>'))
      .max(MAX_LOOKUP_ITEMS, `At most ${MAX_LOOKUP_ITEMS} items`)
  );

const lookupQuerySchema = z.object({
  items: itemsParam,
  lang: z.enum(TRANSLATION_LANGUAGES).default('en'),
});

export type LookedUpItem =
  { itemType: 'book'; item: PublicBookDto } | { itemType: 'product'; item: PublicProductDto };

// Items in the order asked for; ones that no longer exist are left out.
export const lookupItems = async (
  refs: string[],
  lang: z.infer<typeof lookupQuerySchema>['lang']
): Promise<LookedUpItem[]> => {
  const idsOf = (type: string) =>
    refs.filter((ref) => ref.startsWith(`${type}:`)).map((ref) => ref.slice(type.length + 1));
  const [books, products, threshold] = await Promise.all([
    Book.find({ _id: { $in: idsOf('book') } })
      .lean<BookLean[]>()
      .exec(),
    Product.find({ _id: { $in: idsOf('product') } })
      .populate('category')
      .lean<ProductLean[]>()
      .exec(),
    getDefaultLowStockThreshold(),
  ]);
  const found = new Map<string, LookedUpItem>();
  for (const book of books) {
    found.set(`book:${book._id.toString()}`, {
      itemType: 'book',
      item: toPublicBookDto(book, lang, threshold),
    });
  }
  for (const product of products) {
    // A product whose category was removed or switched off isn't shown.
    if (!product.category || product.category.isActive === false) continue;
    found.set(`product:${product._id.toString()}`, {
      itemType: 'product',
      item: toPublicProductDto(product, lang, threshold),
    });
  }
  return refs.flatMap((ref) => {
    const item = found.get(ref.toLowerCase());
    return item ? [item] : [];
  });
};

export const createPublicCatalogRouter = (): Router => {
  const router = express.Router();
  router.get(
    '/items',
    validate({ query: lookupQuerySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      const { items, lang } = req.query as unknown as z.infer<typeof lookupQuerySchema>;
      res.json(await lookupItems(items, lang));
    })
  );
  return router;
};
