import mongoose, { Schema, type Types } from 'mongoose';

export interface GiftCardRedemption {
  order: Types.ObjectId;
  orderNumber: string;
  // Positive when spent on an order; negative when the order gave it back.
  amount: number;
  at: Date;
}

// Who bought a card on the site, and the payment.
export interface GiftCardSale {
  reference: string;
  buyerName: string;
  buyerEmail: string;
  paymentId: string;
}

// A store gift card: a code with a rupee balance, spent at checkout across
// as many orders as it lasts. Bought on the site (see giftCardPurchase), or
// issued by the shop from the admin when sold in person.
export interface GiftCardAttrs {
  code: string;
  initialValue: number;
  balance: number;
  recipientName: string;
  recipientEmail: string | null;
  senderName: string;
  message: string;
  // At least a year from issue (Indian prepaid instrument rules).
  expiresAt: Date;
  isActive: boolean;
  issuedByEmail: string | null;
  // Set for cards bought on the site; null for cards issued from the admin.
  sale: GiftCardSale | null;
  redemptions: GiftCardRedemption[];
}

export interface GiftCardLean extends GiftCardAttrs {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const giftCardSchema = new Schema<GiftCardAttrs>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    initialValue: { type: Number, required: true, min: 1 },
    balance: { type: Number, required: true, min: 0 },
    recipientName: { type: String, trim: true, default: '' },
    recipientEmail: { type: String, trim: true, lowercase: true, default: null },
    senderName: { type: String, trim: true, default: '' },
    message: { type: String, trim: true, default: '' },
    expiresAt: { type: Date, required: true },
    isActive: { type: Boolean, default: true },
    issuedByEmail: { type: String, default: null },
    sale: {
      type: new Schema<GiftCardSale>(
        {
          reference: { type: String, required: true },
          buyerName: { type: String, required: true },
          buyerEmail: { type: String, required: true },
          paymentId: { type: String, required: true },
        },
        { _id: false }
      ),
      default: null,
    },
    redemptions: {
      type: [
        new Schema<GiftCardRedemption>(
          {
            order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
            orderNumber: { type: String, required: true },
            amount: { type: Number, required: true },
            at: { type: Date, required: true },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
  },
  { timestamps: true, versionKey: false }
);

giftCardSchema.index({ createdAt: -1 });

const GiftCard = mongoose.model('GiftCard', giftCardSchema);

export default GiftCard;
