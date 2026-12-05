import { Types } from 'mongoose';
import NotFoundError from '../../common/errors/NotFoundError.js';
import type { ItemType } from '../../common/constants/catalog.js';
import { itemKey, loadCatalogItems } from '../catalog/catalog.service.js';
import Customer, { type CustomerCartLine, type CustomerLean } from './customer.model.js';
import type { CartInput } from './customer.validators.js';

// What the storefront needs to show a cart line before its live quote
// arrives. The quote still re-prices everything at checkout.
export interface CartItemDto {
  itemType: ItemType;
  itemId: string;
  quantity: number;
  title: string;
  subtitle: string;
  price: number;
  coverImageUrl: string | null;
  // Personalized lines only.
  lineId?: string;
  personalization?: string;
}

export interface CartDto {
  items: CartItemDto[];
}

// Joins saved lines to the catalogue. Lines whose book or product has been
// deleted are dropped; unavailable ones stay so the cart can say so.
const toCartDto = async (lines: CustomerCartLine[]): Promise<CartDto> => {
  const refs = lines.map((line) => ({ itemType: line.itemType, itemId: line.item.toString() }));
  const catalog = await loadCatalogItems(refs);
  const items: CartItemDto[] = [];
  lines.forEach((line, index) => {
    const item = catalog.get(itemKey(refs[index]!));
    if (!item) return;
    items.push({
      itemType: line.itemType,
      itemId: refs[index]!.itemId,
      quantity: line.quantity,
      title: item.title,
      subtitle: item.subtitle,
      price: item.price,
      coverImageUrl: item.coverImageUrl,
      ...(line.personalization
        ? { lineId: line.lineId ?? `saved-${index}`, personalization: line.personalization }
        : {}),
    });
  });
  return { items };
};

export const getCart = async (customerId: string): Promise<CartDto> => {
  const customer = await Customer.findById(customerId).select('cart').lean<CustomerLean>().exec();
  if (!customer) throw new NotFoundError('Account not found');
  return toCartDto(customer.cart ?? []);
};

const cartSignature = (lines: CustomerCartLine[]): string =>
  JSON.stringify(
    lines.map((line) => [
      line.itemType,
      line.item.toString(),
      line.quantity,
      line.lineId ?? null,
      line.personalization ?? null,
    ])
  );

// Replaces the whole cart. The browser always holds the full cart, so a
// single PUT is simpler (and safer across tabs) than per-line edits.
export const replaceCart = async (customerId: string, input: CartInput): Promise<CartDto> => {
  // Only keep lines that point at a real item.
  const catalog = await loadCatalogItems(input.items);
  const lines: CustomerCartLine[] = input.items
    .filter((line) => catalog.has(itemKey(line)))
    .map((line) => ({
      itemType: line.itemType,
      item: new Types.ObjectId(line.itemId),
      quantity: line.personalization ? 1 : line.quantity,
      lineId: line.personalization ? (line.lineId ?? null) : null,
      personalization: line.personalization ?? null,
    }));

  const current = await Customer.findById(customerId).select('cart').lean<CustomerLean>().exec();
  if (!current) throw new NotFoundError('Account not found');
  // The browser re-saves the whole cart often; only a real change restarts
  // the cart-reminder clock (so one cart gets at most one reminder).
  if (cartSignature(current.cart ?? []) === cartSignature(lines)) {
    return toCartDto(current.cart ?? []);
  }

  const updated = await Customer.findByIdAndUpdate(
    customerId,
    {
      $set: {
        cart: lines,
        cartUpdatedAt: lines.length > 0 ? new Date() : null,
        cartReminderSentAt: null,
      },
    },
    { new: true, projection: { cart: 1 } }
  )
    .lean<CustomerLean>()
    .exec();
  if (!updated) throw new NotFoundError('Account not found');
  return toCartDto(updated.cart ?? []);
};

export const clearCart = async (customerId: string): Promise<void> => {
  await Customer.updateOne(
    { _id: customerId },
    { $set: { cart: [], cartUpdatedAt: null, cartReminderSentAt: null } }
  ).exec();
};
