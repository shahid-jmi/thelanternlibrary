import type { FilterQuery } from 'mongoose';
import NotFoundError from '../../common/errors/NotFoundError.js';
import { fieldError } from '../../common/errors/ValidationError.js';
import type { TranslationLanguage } from '../../common/constants/languages.js';
import {
  applyImagePlan,
  deleteItemImagesQuietly,
  imagesOf,
  planImages,
} from '../../common/services/item-images.service.js';
import * as productRepository from './product.repository.js';
import * as categoryRepository from '../categories/category.repository.js';
import {
  toAdminProductDto,
  toPublicProductDto,
  type AdminProductDto,
  type PublicProductDto,
} from './product.mapper.js';
import type { ProductAttrs } from './product.model.js';
import type {
  ListAdminProductsQuery,
  ListPublicProductsQuery,
  UpsertProductInput,
} from './product.validators.js';
import type { AdminPage } from '../../common/validation/adminList.js';
import { getDefaultLowStockThreshold } from '../settings/settings.service.js';
import { applyStockFromForm } from '../inventory/inventory.service.js';
import type { Actor } from '../../common/utils/actor.js';
import { escapeRegex } from '../../common/utils/regex.js';
import { isSlugFree, slugTaken, slugUpdate } from '../../common/utils/slug.js';
import Product from './product.model.js';
import { queueBackInStockCheck } from '../stock-alerts/stockAlert.service.js';
import { pageWindow } from '../../common/utils/paging.js';

const toAdminDto = async (
  product: Parameters<typeof toAdminProductDto>[0]
): Promise<AdminProductDto> => toAdminProductDto(product, await getDefaultLowStockThreshold());

interface UploadedFile {
  buffer: Buffer;
}

const IMAGE_PREFIX = 'products';

// A product may only ever be assigned to a category that exists and is active.
const assertAssignableCategory = async (categoryId: string): Promise<void> => {
  const category = await categoryRepository.findById(categoryId);

  if (!category) {
    throw fieldError('category', 'Category does not exist');
  }

  if (!category.isActive) {
    throw fieldError('category', 'Category is inactive; assign an active category');
  }
};

export interface PublicProductPage {
  products: PublicProductDto[];
  total: number;
  page: number;
  pageSize: number;
}

export const listPublicProducts = async (
  filters: ListPublicProductsQuery
): Promise<PublicProductPage> => {
  const { page, pageSize, sort } = filters;
  const empty = { products: [], total: 0, page, pageSize };
  const query: FilterQuery<ProductAttrs> = {};

  if (filters.category) {
    const category = await categoryRepository.findBySlug(filters.category);

    // An unknown or deactivated category has no public products.
    if (!category || !category.isActive) {
      return empty;
    }

    query.category = category._id;
  }

  if (filters.available !== undefined) {
    query.isAvailable = filters.available;
  }

  if (filters.featured !== undefined) {
    query.isFeatured = filters.featured;
  }

  if (filters.inStock) {
    query.isAvailable = true;
    query.stock = { $ne: 0 };
  }

  if (filters.search) {
    const pattern = { $regex: escapeRegex(filters.search), $options: 'i' };
    query.$or = [{ 'name.en': pattern }, { 'name.ur': pattern }];
  }

  const [{ products, total }, threshold] = await Promise.all([
    productRepository.findPublicProducts(query, {
      sort,
      ...pageWindow({ page, pageSize }),
    }),
    getDefaultLowStockThreshold(),
  ]);
  return {
    products: products.map((product) => toPublicProductDto(product, filters.lang, threshold)),
    total,
    page,
    pageSize,
  };
};

export const getPublicProductById = async (
  id: string,
  lang: TranslationLanguage = 'en'
): Promise<PublicProductDto> => {
  const product = await productRepository.findByIdOrSlug(id);

  if (!product) {
    throw new NotFoundError('Product not found');
  }

  return toPublicProductDto(product, lang, await getDefaultLowStockThreshold());
};

export const RELATED_LIMIT = 8;

// "You may also like": other products in the same category that can be
// bought, newest first.
export const listRelatedProducts = async (
  id: string,
  lang: TranslationLanguage = 'en'
): Promise<PublicProductDto[]> => {
  const product = await productRepository.findByIdOrSlug(id);
  if (!product) throw new NotFoundError('Product not found');

  const [{ products: related }, threshold] = await Promise.all([
    productRepository.findPublicProducts(
      { _id: { $ne: product._id }, category: product.category._id, isAvailable: true },
      { sort: 'newest', skip: 0, limit: RELATED_LIMIT }
    ),
    getDefaultLowStockThreshold(),
  ]);
  return related.map((item) => toPublicProductDto(item, lang, threshold));
};

export const listAdminProducts = async (
  query: ListAdminProductsQuery
): Promise<AdminPage<AdminProductDto>> => {
  const [{ items, total }, threshold] = await Promise.all([
    productRepository.findAdminProducts(query),
    getDefaultLowStockThreshold(),
  ]);
  return {
    items: items.map((product) => toAdminProductDto(product, threshold)),
    total,
    page: query.page,
    pageSize: query.pageSize,
  };
};

/** One product for the admin's edit form. */
export const getAdminProduct = async (id: string): Promise<AdminProductDto> => {
  const [product, threshold] = await Promise.all([
    productRepository.findById(id),
    getDefaultLowStockThreshold(),
  ]);
  if (!product) throw new NotFoundError('Product not found');
  return toAdminProductDto(product, threshold);
};

export const createProduct = async (
  payload: UpsertProductInput,
  files: UploadedFile[],
  actor: Actor
): Promise<AdminProductDto> => {
  const { stock = null, imageOrder, slug, ...fields } = payload;
  if (slug && !(await isSlugFree(Product, slug))) throw slugTaken(slug);
  await assertAssignableCategory(fields.category);

  const { images, uploaded } = await applyImagePlan(
    planImages([], files.length, imageOrder),
    files,
    IMAGE_PREFIX
  );

  let product;
  try {
    product = await productRepository.createProduct({
      ...fields,
      ...(slug ? { slug } : {}),
      compareAtPrice: fields.compareAtPrice ?? null,
      lowStockThreshold: fields.lowStockThreshold ?? null,
      shippingClass: fields.shippingClass ?? null,
      personalizationEnabled: fields.personalizationEnabled ?? false,
      personalizationLabel: fields.personalizationLabel ?? null,
      personalizationMaxLength: fields.personalizationMaxLength ?? null,
      ratingAverage: 0,
      ratingCount: 0,
      stock: null,
      isAvailable: fields.isAvailable ?? true,
      isFeatured: fields.isFeatured ?? false,
      images,
    });
  } catch (error) {
    await deleteItemImagesQuietly(uploaded);
    throw error;
  }

  if (stock !== null) {
    await applyStockFromForm(
      { itemType: 'product', _id: product._id, title: product.name.en },
      null,
      stock,
      actor
    );
    product.stock = stock;
  }

  return toAdminDto(product);
};

export const updateProduct = async (
  id: string,
  payload: UpsertProductInput,
  files: UploadedFile[],
  actor: Actor
): Promise<AdminProductDto> => {
  const { stock, imageOrder, slug, ...fields } = payload;
  const existingProduct = await productRepository.findById(id);

  if (!existingProduct) {
    throw new NotFoundError('Product not found');
  }

  await assertAssignableCategory(fields.category);

  const plan = planImages(imagesOf(existingProduct), files.length, imageOrder);
  const { images, uploaded } = await applyImagePlan(plan, files, IMAGE_PREFIX);

  let updatedProduct;
  try {
    updatedProduct = await productRepository.updateProductById(id, {
      ...fields,
      ...(await slugUpdate(Product, existingProduct, {
        requested: slug,
        oldTitle: existingProduct.name.en,
        newTitle: fields.name.en,
        fallback: 'item',
      })),
      images,
      $unset: { coverImage: 1 },
    });
  } catch (error) {
    await deleteItemImagesQuietly(uploaded);
    throw error;
  }

  if (!updatedProduct) {
    await deleteItemImagesQuietly(uploaded);
    throw new NotFoundError('Product not found');
  }

  // Only now that the product points at its new images is it safe to delete
  // the ones it dropped.
  await deleteItemImagesQuietly(plan.removed);

  // Stock goes through the inventory service so the change is recorded in
  // the item's stock history. Left out of the form = unchanged.
  if (stock !== undefined && stock !== (existingProduct.stock ?? null)) {
    await applyStockFromForm(
      { itemType: 'product', _id: updatedProduct._id, title: updatedProduct.name.en },
      existingProduct.stock ?? null,
      stock,
      actor
    );
    updatedProduct.stock = stock;
  }

  // Back on sale (made available, or restocked from the form)? Tell anyone waiting.
  if (updatedProduct.isAvailable) queueBackInStockCheck({ itemType: 'product', itemId: id });

  return toAdminDto(updatedProduct);
};

export const deleteProduct = async (id: string): Promise<void> => {
  const deletedProduct = await productRepository.deleteProductById(id);

  if (!deletedProduct) {
    throw new NotFoundError('Product not found');
  }

  await deleteItemImagesQuietly(imagesOf(deletedProduct));
};

export const updateAvailability = async (
  id: string,
  isAvailable: boolean
): Promise<AdminProductDto> => {
  const updatedProduct = await productRepository.updateAvailabilityById(id, isAvailable);

  if (!updatedProduct) {
    throw new NotFoundError('Product not found');
  }

  if (isAvailable) queueBackInStockCheck({ itemType: 'product', itemId: id });

  return toAdminDto(updatedProduct);
};

export const updateFeatured = async (id: string, isFeatured: boolean): Promise<AdminProductDto> => {
  const updatedProduct = await productRepository.updateFeaturedById(id, isFeatured);

  if (!updatedProduct) {
    throw new NotFoundError('Product not found');
  }

  return toAdminDto(updatedProduct);
};
