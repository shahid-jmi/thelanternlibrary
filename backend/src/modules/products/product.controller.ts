import type { ListAdminProductsQuery } from './product.validators.js';
import type { Request, Response } from 'express';

// Photos from the multipart "images" field (see uploadItemImages).
const filesOf = (req: Request) => (req.files as Express.Multer.File[] | undefined) ?? [];
import * as productService from './product.service.js';
import { actorOf } from '../../common/utils/actor.js';
import type {
  GetPublicProductQuery,
  ListPublicProductsQuery,
  UpdateAvailabilityInput,
  UpdateFeaturedInput,
  UpsertProductInput,
} from './product.validators.js';

export const listPublicProducts = async (req: Request, res: Response): Promise<void> => {
  const filters = req.query as unknown as ListPublicProductsQuery;
  res.json(await productService.listPublicProducts(filters));
};

export const getPublicProductById = async (req: Request, res: Response): Promise<void> => {
  const { lang } = req.query as unknown as GetPublicProductQuery;
  const product = await productService.getPublicProductById(req.params.id as string, lang);
  res.json(product);
};

export const listRelatedProducts = async (req: Request, res: Response): Promise<void> => {
  const { lang } = req.query as unknown as GetPublicProductQuery;
  res.json(await productService.listRelatedProducts(req.params.id as string, lang));
};

export const listAdminProducts = async (req: Request, res: Response): Promise<void> => {
  res.json(await productService.listAdminProducts(req.query as unknown as ListAdminProductsQuery));
};

export const getAdminProduct = async (req: Request, res: Response): Promise<void> => {
  res.json(await productService.getAdminProduct(req.params.id as string));
};

export const createProduct = async (req: Request, res: Response): Promise<void> => {
  const product = await productService.createProduct(
    req.body as UpsertProductInput,
    filesOf(req),
    actorOf(req)
  );
  res.status(201).json(product);
};

export const updateProduct = async (req: Request, res: Response): Promise<void> => {
  const product = await productService.updateProduct(
    req.params.id as string,
    req.body as UpsertProductInput,
    filesOf(req),
    actorOf(req)
  );
  res.json(product);
};

export const deleteProduct = async (req: Request, res: Response): Promise<void> => {
  await productService.deleteProduct(req.params.id as string);
  res.json({ message: 'Product deleted' });
};

export const updateAvailability = async (req: Request, res: Response): Promise<void> => {
  const { isAvailable } = req.body as UpdateAvailabilityInput;
  const product = await productService.updateAvailability(req.params.id as string, isAvailable);
  res.json(product);
};

export const updateFeatured = async (req: Request, res: Response): Promise<void> => {
  const { isFeatured } = req.body as UpdateFeaturedInput;
  const product = await productService.updateFeatured(req.params.id as string, isFeatured);
  res.json(product);
};
