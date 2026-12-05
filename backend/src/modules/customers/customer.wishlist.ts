import { Types } from 'mongoose';
import NotFoundError from '../../common/errors/NotFoundError.js';
import type { ItemType, StockStatus } from '../../common/constants/catalog.js';
import { getStockInfo } from '../../common/utils/stock.js';
import { itemKey, loadCatalogItems } from '../catalog/catalog.service.js';
import { getDefaultLowStockThreshold } from '../settings/settings.service.js';
import Customer, { type CustomerLean, type CustomerWishlistEntry } from './customer.model.js';
import type { WishlistInput } from './customer.validators.js';

export interface WishlistItemDto {
  itemType: ItemType;
  itemId: string;
  title: string;
  subtitle: string;
  price: number;
  coverImageUrl: string | null;
  isAvailable: boolean;
  stockStatus: StockStatus;
  // A personalized product: the customer writes the message on its page first.
  needsPersonalization: boolean;
  addedAt: string;
}

export interface WishlistDto {
  items: WishlistItemDto[];
}

// Joins saved entries to the catalogue. Deleted items are dropped; hidden or
// sold-out ones stay so the wishlist can say so (and show them again later).
const toWishlistDto = async (entries: CustomerWishlistEntry[]): Promise<WishlistDto> => {
  const refs = entries.map((entry) => ({
    itemType: entry.itemType,
    itemId: entry.item.toString(),
  }));
  const [catalog, defaultThreshold] = await Promise.all([
    loadCatalogItems(refs),
    getDefaultLowStockThreshold(),
  ]);
  const items: WishlistItemDto[] = [];
  entries.forEach((entry, index) => {
    const item = catalog.get(itemKey(refs[index]!));
    if (!item) return;
    items.push({
      itemType: entry.itemType,
      itemId: refs[index]!.itemId,
      title: item.title,
      subtitle: item.subtitle,
      price: item.price,
      coverImageUrl: item.coverImageUrl,
      isAvailable: item.isAvailable,
      stockStatus: getStockInfo(item, defaultThreshold).status,
      needsPersonalization: item.personalization !== null,
      addedAt: entry.addedAt.toISOString(),
    });
  });
  return { items };
};

export const getWishlist = async (customerId: string): Promise<WishlistDto> => {
  const customer = await Customer.findById(customerId)
    .select('wishlist')
    .lean<CustomerLean>()
    .exec();
  if (!customer) throw new NotFoundError('Account not found');
  return toWishlistDto(customer.wishlist ?? []);
};

// Replaces the whole wishlist, like the cart: the browser always holds the
// full list. Items already saved keep their original "added" date.
export const replaceWishlist = async (
  customerId: string,
  input: WishlistInput
): Promise<WishlistDto> => {
  const [customer, catalog] = await Promise.all([
    Customer.findById(customerId).select('wishlist').lean<CustomerLean>().exec(),
    loadCatalogItems(input.items),
  ]);
  if (!customer) throw new NotFoundError('Account not found');

  const previouslyAdded = new Map(
    (customer.wishlist ?? []).map((entry) => [
      itemKey({ itemType: entry.itemType, itemId: entry.item.toString() }),
      entry.addedAt,
    ])
  );
  const now = new Date();
  const entries: CustomerWishlistEntry[] = input.items
    .filter((entry) => catalog.has(itemKey(entry)))
    .map((entry) => ({
      itemType: entry.itemType,
      item: new Types.ObjectId(entry.itemId),
      addedAt: previouslyAdded.get(itemKey(entry)) ?? now,
    }));

  const updated = await Customer.findByIdAndUpdate(
    customerId,
    { $set: { wishlist: entries } },
    { new: true, projection: { wishlist: 1 } }
  )
    .lean<CustomerLean>()
    .exec();
  if (!updated) throw new NotFoundError('Account not found');
  return toWishlistDto(updated.wishlist ?? []);
};
