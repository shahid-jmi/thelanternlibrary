import express, { type Request, type Response, type Router } from 'express';
import asyncHandler from '../../common/utils/asyncHandler.js';
import Book from '../books/book.model.js';
import Product from '../products/product.model.js';
import Category from '../categories/category.model.js';

interface SitemapEntry {
  slug: string;
  updatedAt: Date;
}

export interface SitemapData {
  books: SitemapEntry[];
  products: SitemapEntry[];
  categories: SitemapEntry[];
}

type Row = { _id: { toString(): string }; slug?: string | null; updatedAt: Date };
const toEntry = (row: Row): SitemapEntry => ({
  slug: row.slug ?? row._id.toString(),
  updatedAt: row.updatedAt,
});

// Every public page worth indexing: available books and products, active
// categories. The storefront's /sitemap.xml turns this into XML with its own
// domain, so each environment lists its own URLs.
export const getSitemapData = async (): Promise<SitemapData> => {
  const fields = { slug: 1, updatedAt: 1 };
  const [books, products, categories] = await Promise.all([
    Book.find({ isAvailable: true }, fields).sort({ createdAt: -1 }).lean<Row[]>().exec(),
    Product.find({ isAvailable: true }, fields).sort({ createdAt: -1 }).lean<Row[]>().exec(),
    Category.find({ isActive: true }, fields).sort({ createdAt: -1 }).lean<Row[]>().exec(),
  ]);
  return {
    books: books.map(toEntry),
    products: products.map(toEntry),
    categories: categories.map(toEntry),
  };
};

export const createPublicSeoRouter = (): Router => {
  const router = express.Router();
  router.get(
    '/sitemap',
    asyncHandler(async (req: Request, res: Response) => {
      // Crawlers ask rarely; a short cache keeps repeat hits cheap.
      res.set('Cache-Control', 'public, max-age=3600');
      res.json(await getSitemapData());
    })
  );
  return router;
};
