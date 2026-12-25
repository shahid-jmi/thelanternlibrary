import { z } from 'zod';
import { passwordSchema } from '../../common/validation/password.js';
import { objectId } from '../../common/validation/objectId.js';
import { booleanFromString } from '../../common/validation/booleanFromString.js';
import { addressRegionFields, checkAddressRegion } from '../../common/validation/address.js';
import { checkPhoneField, isDialableProfilePhone } from '../../common/validation/phone.js';
import { ITEM_TYPES } from '../../common/constants/catalog.js';
import { MAX_LINE_QUANTITY, MAX_ORDER_LINES } from '../orders/order.validators.js';
import { lineIdInput, personalizationInput } from '../../common/validation/personalization.js';

const email = z
  .string({ message: 'A valid email is required' })
  .trim()
  .toLowerCase()
  .email('A valid email is required');

const name = z.string().trim().min(1, 'Name is required').max(120, 'Name is too long');
const phone = z.string().trim().max(30, 'Phone number is too long');
// The account's own phone (no country beside it): optional, India's rule,
// or another country's code (+971…). Sign-up and the profile share it.
const profilePhone = phone.refine(isDialableProfilePhone, {
  message: 'Enter a 10-digit mobile number, or include the country code (e.g. +971 50 123 4567)',
});

export const registerBodySchema = z.object({
  email,
  password: passwordSchema,
  name,
  phone: profilePhone.optional().default(''),
});

export const loginBodySchema = z.object({
  email,
  password: z.string({ message: 'Password is required' }).min(1, 'Password is required'),
});

export const tokenBodySchema = z.object({
  token: z.string({ message: 'The link is invalid' }).min(1, 'The link is invalid'),
});

// Which page the social button was pressed on. From the sign-in page an
// unknown account is not created straight away — the customer confirms first.
export const SIGN_IN_INTENTS = ['signin', 'signup'] as const;
const intent = z.enum(SIGN_IN_INTENTS).optional().default('signup');

export const googleBodySchema = z.object({
  credential: z.string({ message: 'Google sign-in failed' }).min(1, 'Google sign-in failed'),
  intent,
});

export const facebookBodySchema = z.object({
  code: z.string({ message: 'Facebook sign-in failed' }).min(1, 'Facebook sign-in failed'),
  redirectUri: z.string({ message: 'Invalid redirect URI' }).min(1, 'Invalid redirect URI'),
  intent,
});

export const facebookCompleteBodySchema = z.object({
  pendingToken: z.string({ message: 'Please continue with Facebook again' }).min(1),
  // Only needed when Facebook didn't share one.
  email: email.optional(),
});

export type SignInIntent = (typeof SIGN_IN_INTENTS)[number];

export const forgotPasswordBodySchema = z.object({ email });

// The six-digit code from a confirmation email. Spaces are ignored, as
// people often type or paste it as "123 456".
export const emailCodeBodySchema = z.object({
  email,
  code: z.preprocess(
    (value) => (typeof value === 'string' ? value.replace(/\s/g, '') : value),
    z.string({ message: 'Enter the 6-digit code' }).regex(/^\d{6}$/, 'Enter the 6-digit code')
  ),
});
export const resendCodeBodySchema = z.object({ email });

export const resetPasswordBodySchema = z.object({
  token: z.string({ message: 'The link is invalid' }).min(1, 'The link is invalid'),
  newPassword: passwordSchema,
});

// Deleting your own account: the password again if the account has one,
// otherwise (Google or Facebook only) the account's email typed out.
export const deleteMyAccountBodySchema = z.object({
  password: z.string().max(200).optional(),
  confirmEmail: z.string().trim().toLowerCase().max(254).optional(),
  deleteReviews: z.boolean().default(true),
});
export type DeleteMyAccountInput = z.infer<typeof deleteMyAccountBodySchema>;

export const changePasswordBodySchema = z
  .object({
    // Optional only for Google accounts setting their first password; the
    // service enforces it whenever the account already has one.
    currentPassword: z.string().optional(),
    newPassword: passwordSchema,
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'New password must be different from the current password',
    path: ['newPassword'],
  });

export const updateProfileBodySchema = z.object({
  name,
  phone: profilePhone,
  // Left out = unchanged (older app builds don't send it).
  cartReminders: z.boolean().optional(),
});

export const addressBodySchema = z
  .object({
    label: z.string().trim().max(40, 'Label is too long').optional().default(''),
    name,
    phone: phone.min(1, 'Phone number is required'),
    altPhone: phone.optional().default(''),
    addressLine: z.string().trim().min(1, 'Address is required').max(500, 'Address is too long'),
    locality: z
      .string()
      .trim()
      .min(1, 'Locality / area is required')
      .max(120, 'Locality / area is too long'),
    city: z.string().trim().min(1, 'City is required').max(120, 'City is too long'),
    ...addressRegionFields,
    isDefault: z.boolean().optional().default(false),
  })
  .superRefine((address, ctx) => {
    checkAddressRegion(address, ctx);
    // Saved addresses fill checkout, so they meet its phone rule too.
    checkPhoneField(address.phone, address.country, ctx, 'phone');
    checkPhoneField(address.altPhone, address.country, ctx, 'altPhone');
  });

export const addressIdParamsSchema = z.object({ addressId: objectId('Invalid address id') });
export const customerOrderParamsSchema = z.object({ id: objectId('Invalid order id') });

export const listCustomerOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export const listAdminCustomersQuerySchema = z.object({
  search: z.string().trim().min(1).max(100, 'search must be at most 100 characters').optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const customerIdParamsSchema = z.object({ id: objectId('Invalid customer id') });

export const deleteAdminCustomerQuerySchema = z.object({
  // Reviews stay up (first name and last initial) unless the customer asked
  // for those to be removed too.
  deleteReviews: booleanFromString('deleteReviews must be a boolean').default(false),
});
export type DeleteAdminCustomerQuery = z.infer<typeof deleteAdminCustomerQuerySchema>;

// Same limits as an order, except an empty cart is fine. If an item appears
// twice, the lines are folded into one with the larger quantity.
export const cartBodySchema = z.object({
  items: z
    .array(
      z.object({
        itemType: z.enum(ITEM_TYPES, { message: 'Item type must be "book" or "product"' }),
        itemId: objectId('Invalid item id'),
        quantity: z
          .number({ message: 'Quantity must be a number' })
          .int('Quantity must be a whole number')
          .min(1, 'Quantity must be at least 1')
          .max(MAX_LINE_QUANTITY, `You can order at most ${MAX_LINE_QUANTITY} of one item`),
        lineId: lineIdInput.optional(),
        personalization: personalizationInput.optional(),
      }),
      { message: 'items must be a list' }
    )
    .max(MAX_ORDER_LINES, `A cart can have at most ${MAX_ORDER_LINES} different items`)
    .transform((lines) => {
      const byKey = new Map<string, (typeof lines)[number]>();
      for (const [index, line] of lines.entries()) {
        // Each message is its own line, so personalized lines are never folded.
        const key = line.personalization
          ? `personalized:${line.lineId ?? index}`
          : `${line.itemType}:${line.itemId}`;
        const existing = byKey.get(key);
        if (!existing || line.quantity > existing.quantity) byKey.set(key, line);
      }
      return [...byKey.values()];
    }),
});

export const MAX_WISHLIST_ITEMS = 100;

// The whole wishlist, newest first. Duplicates keep their first (newest)
// position.
export const wishlistBodySchema = z.object({
  items: z
    .array(
      z.object({
        itemType: z.enum(ITEM_TYPES, { message: 'Item type must be "book" or "product"' }),
        itemId: objectId('Invalid item id'),
      }),
      { message: 'items must be a list' }
    )
    .max(MAX_WISHLIST_ITEMS, `A wishlist can have at most ${MAX_WISHLIST_ITEMS} items`)
    .transform((entries) => {
      const seen = new Set<string>();
      return entries.filter((entry) => {
        const key = `${entry.itemType}:${entry.itemId}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }),
});

export type WishlistInput = z.infer<typeof wishlistBodySchema>;
export type CartInput = z.infer<typeof cartBodySchema>;
export type RegisterInput = z.infer<typeof registerBodySchema>;
export type LoginInput = z.infer<typeof loginBodySchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordBodySchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileBodySchema>;
export type AddressInput = z.infer<typeof addressBodySchema>;
export type ListCustomerOrdersQuery = z.infer<typeof listCustomerOrdersQuerySchema>;
export type ListAdminCustomersQuery = z.infer<typeof listAdminCustomersQuerySchema>;
