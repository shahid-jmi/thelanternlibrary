import { Types } from 'mongoose';
import Order from './order.model.js';
import Customer from '../customers/customer.model.js';

// Orders that never went through don't count as having ordered: cancelled,
// left unpaid until they expired, or still waiting for the payment (a retry
// after closing the payment window is still a first order).
const NOT_AN_ORDER = ['cancelled', 'expired', 'awaiting_payment'];

/** Who is buying, as far as is known: the account, and any phone or email. */
export interface Shopper {
  customerId: string | null;
  phones?: (string | null | undefined)[];
  emails?: (string | null | undefined)[];
}

const present = (values: (string | null | undefined)[] = []): string[] => [
  ...new Set(values.map((value) => value?.trim()).filter((value): value is string => !!value)),
];

/**
 * Has this person ordered before? Matched by the account, or by any of the
 * phone numbers or emails (so orders placed as a guest count too).
 */
export const hasEarlierOrder = async ({
  customerId,
  phones,
  emails,
}: Shopper): Promise<boolean> => {
  const who: Record<string, unknown>[] = [
    ...(customerId ? [{ customer: new Types.ObjectId(customerId) }] : []),
    ...present(phones).map((phone) => ({ customerPhone: phone })),
    ...present(emails).map((email) => ({ customerEmail: email.toLowerCase() })),
  ];
  if (who.length === 0) return false;
  return (await Order.exists({ status: { $nin: NOT_AN_ORDER }, $or: who }).exec()) !== null;
};

/** A signed-in customer, with the email and phone on their account. */
export const accountShopper = async (customerId: string): Promise<Shopper> => {
  const customer = await Customer.findById(customerId)
    .select('email phone')
    .lean<{ email?: string; phone?: string }>()
    .exec();
  return {
    customerId,
    emails: [customer?.email],
    phones: [customer?.phone],
  };
};
