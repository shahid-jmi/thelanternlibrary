import { catalogStatusFilter, contains } from '../../common/validation/adminList.js';
import { pageWindow } from '../../common/utils/paging.js';
import type { ListAdminProductsQuery } from './product.validators.js';
import type { FilterQuery } from 'mongoose';
import Product, { type ProductAttrs, type ProductLean } from './product.model.js';
import { catalogSortSpec, type CatalogSort } from '../../common/constants/catalog.js';
import { slugLookup } from '../../common/utils/slug.js';
import type { ItemImage } from '../../common/models/itemImage.js';
import type { LocalizedText } from '../../common/models/localizedText.js';
import type { ShippingClass } from '../../common/constants/catalog.js';

export interface CreateProductPayload {
  name: LocalizedText;
  description: LocalizedText;
  category: string;
  price: number;
  compareAtPrice?: number | null;
  ratingAverage?: number;
  ratingCount?: number;
  slug?: string;
  images: ItemImage[];
  isAvailable: boolean;
  isFeatured: boolean;
  stock?: number | null;
  lowStockThreshold?: number | null;
  shippingClass?: ShippingClass | null;
  personalizationEnabled?: boolean;
  personalizationLabel?: LocalizedText | null;
  personalizationMaxLength?: number | null;
}

// $unset clears the legacy single coverImage once images are written.
export type UpdateProductPayload = Partial<CreateProductPayload> & {
  $unset?: Record<string, 1>;
  slug?: string;
  $addToSet?: { oldSlugs: string };
};

export const findPublicProducts = async (
  query: FilterQuery<ProductAttrs>,
  { sort, skip, limit }: { sort: CatalogSort; skip: number; limit: number }
): Promise<{ products: ProductLean[]; total: number }> => {
  const [products, total] = await Promise.all([
    Product.find(query)
      .sort(catalogSortSpec(sort, 'name.en'))
      .skip(skip)
      .limit(limit)
      .populate('category')
      .lean<ProductLean[]>()
      .exec(),
    Product.countDocuments(query).exec(),
  ]);
  return { products, total };
};

export const findById = async (id: string): Promise<ProductLean | null> =>
  Product.findById(id).populate('category').lean<ProductLean>().exec();

// By ObjectId, slug, or a slug it used to have.
export const findByIdOrSlug = async (key: string): Promise<ProductLean | null> =>
  Product.findOne(slugLookup(key)).populate('category').lean<ProductLean>().exec();

/** One page of the admin's product list; search and filters cover every product. */
export const findAdminProducts = async (
  query: ListAdminProductsQuery
): Promise<{ items: ProductLean[]; total: number }> => {
  const filter: FilterQuery<ProductAttrs> = {
    ...catalogStatusFilter(query.status),
    ...(query.category ? { category: query.category } : {}),
    ...(query.search
      ? { $or: [{ 'name.en': contains(query.search) }, { 'name.ur': contains(query.search) }] }
      : {}),
  };
  const { skip, limit } = pageWindow(query);
  const [items, total] = await Promise.all([
    Product.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate('category')
      .lean<ProductLean[]>()
      .exec(),
    Product.countDocuments(filter).exec(),
  ]);
  return { items, total };
};

export const createProduct = async (payload: CreateProductPayload): Promise<ProductLean> => {
  const created = await Product.create(payload);
  const product = await findById(created._id.toString());

  if (!product) {
    throw new Error('Failed to load created product');
  }

  return product;
};

export const updateProductById = async (
  id: string,
  payload: UpdateProductPayload
): Promise<ProductLean | null> =>
  Product.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  })
    .populate('category')
    .lean<ProductLean>()
    .exec();

export const deleteProductById = async (id: string): Promise<ProductLean | null> =>
  Product.findByIdAndDelete(id).populate('category').lean<ProductLean>().exec();

export const updateAvailabilityById = async (
  id: string,
  isAvailable: boolean
): Promise<ProductLean | null> =>
  Product.findByIdAndUpdate(
    id,
    { isAvailable },
    {
      new: true,
      runValidators: true,
    }
  )
    .populate('category')
    .lean<ProductLean>()
    .exec();

export const updateFeaturedById = async (
  id: string,
  isFeatured: boolean
): Promise<ProductLean | null> =>
  Product.findByIdAndUpdate(
    id,
    { isFeatured },
    {
      new: true,
      runValidators: true,
    }
  )
    .populate('category')
    .lean<ProductLean>()
    .exec();

export const countByCategoryId = async (categoryId: string): Promise<number> =>
  Product.countDocuments({ category: categoryId }).exec();
