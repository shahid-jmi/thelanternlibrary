import mongoose, { Schema, type HydratedDocument, type Types } from 'mongoose';
import { ITEM_TYPES, type ItemType } from '../../common/constants/catalog.js';

export const MAX_ADDRESSES = 10;

export interface CustomerAddress {
  _id: Types.ObjectId;
  // e.g. "Home", "Office". Optional.
  label: string;
  name: string;
  phone: string;
  altPhone: string;
  addressLine: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  // ISO code; 'IN' for addresses saved before this existed.
  country: string;
  isDefault: boolean;
}

// A saved cart line: just what to buy. Titles and prices are looked up fresh
// whenever the cart is read, so nothing here can go stale.
export interface CustomerCartLine {
  itemType: ItemType;
  item: Types.ObjectId;
  quantity: number;
  // Personalized lines: the browser's id for the line and the message.
  lineId?: string | null;
  personalization?: string | null;
}

// A wishlisted book or product. Like cart lines, display details are looked
// up fresh on every read.
export interface CustomerWishlistEntry {
  itemType: ItemType;
  item: Types.ObjectId;
  addedAt: Date;
}

export interface CustomerAttrs {
  email: string;
  // null for accounts created with Google that never set a password.
  passwordHash: string | null;
  // Google's stable user id ("sub"), once the account is linked to Google.
  googleId: string | null;
  // Facebook's app-scoped user id, once the account is linked to Facebook.
  facebookId: string | null;
  name: string;
  phone: string;
  isActive: boolean;
  emailVerifiedAt: Date | null;
  emailVerificationTokenHash: string | null;
  emailVerificationExpiresAt: Date | null;
  passwordResetTokenHash: string | null;
  passwordResetExpiresAt: Date | null;
  // Bumped on password change/reset so every older login stops working.
  tokenVersion: number;
  lastLoginAt: Date | null;
  addresses: CustomerAddress[];
  // The signed-in cart, so it follows the customer between browsers.
  cart: CustomerCartLine[];
  // Saved-for-later items, newest first.
  wishlist: CustomerWishlistEntry[];
  // When the cart's contents last changed, and when the one "you left
  // something in your cart" email for that cart went out.
  cartUpdatedAt: Date | null;
  cartReminderSentAt: Date | null;
  cartRemindersOptOut: boolean;
  // For the one-click "stop these reminders" link, so it works without
  // signing in. Given out with the first reminder.
  cartRemindersToken: string | null;
}

export interface CustomerLean extends CustomerAttrs {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export type CustomerDocument = HydratedDocument<CustomerAttrs>;

const addressSchema = new Schema<CustomerAddress>({
  label: { type: String, trim: true, default: '' },
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  altPhone: { type: String, trim: true, default: '' },
  addressLine: { type: String, required: true, trim: true },
  locality: { type: String, required: true, trim: true },
  city: { type: String, required: true, trim: true },
  // Checked by the validators: an Indian state in India, free text abroad.
  state: { type: String, trim: true, default: '' },
  pincode: { type: String, trim: true, default: '' },
  country: { type: String, default: 'IN' },
  isDefault: { type: Boolean, default: false },
});

const cartLineSchema = new Schema<CustomerCartLine>(
  {
    itemType: { type: String, enum: ITEM_TYPES, required: true },
    item: { type: Schema.Types.ObjectId, required: true },
    quantity: { type: Number, required: true, min: 1 },
    lineId: { type: String, default: null },
    personalization: { type: String, default: null },
  },
  { _id: false }
);

const wishlistEntrySchema = new Schema<CustomerWishlistEntry>(
  {
    itemType: { type: String, enum: ITEM_TYPES, required: true },
    item: { type: Schema.Types.ObjectId, required: true },
    addedAt: { type: Date, required: true },
  },
  { _id: false }
);

const customerSchema = new Schema<CustomerAttrs>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, default: null },
    googleId: { type: String, default: null },
    facebookId: { type: String, default: null },
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true },
    emailVerifiedAt: { type: Date, default: null },
    emailVerificationTokenHash: { type: String, default: null },
    emailVerificationExpiresAt: { type: Date, default: null },
    passwordResetTokenHash: { type: String, default: null },
    passwordResetExpiresAt: { type: Date, default: null },
    tokenVersion: { type: Number, default: 0 },
    lastLoginAt: { type: Date, default: null },
    addresses: { type: [addressSchema], default: [] },
    cart: { type: [cartLineSchema], default: [] },
    wishlist: { type: [wishlistEntrySchema], default: [] },
    cartUpdatedAt: { type: Date, default: null },
    cartReminderSentAt: { type: Date, default: null },
    cartRemindersOptOut: { type: Boolean, default: false },
    cartRemindersToken: { type: String, default: null },
  },
  { timestamps: true, versionKey: false }
);

customerSchema.index({ emailVerificationTokenHash: 1 });
customerSchema.index({ passwordResetTokenHash: 1 });
customerSchema.index({ createdAt: -1 });
customerSchema.index({ cartReminderSentAt: 1, cartUpdatedAt: 1 });
customerSchema.index(
  { cartRemindersToken: 1 },
  { unique: true, partialFilterExpression: { cartRemindersToken: { $type: 'string' } } }
);
customerSchema.index(
  { googleId: 1 },
  { unique: true, partialFilterExpression: { googleId: { $type: 'string' } } }
);
customerSchema.index(
  { facebookId: 1 },
  { unique: true, partialFilterExpression: { facebookId: { $type: 'string' } } }
);

const Customer = mongoose.model('Customer', customerSchema);

export default Customer;
