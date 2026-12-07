import mongoose, { Schema, type Types } from 'mongoose';

export interface GiftCardRedemption {
  order: Types.ObjectId;
  orderNumber: string;
  // Positive when spent on an order; negative when the order gave it back.
  amount: number;
  at: Date;
}

// A store gift card: a code with a rupee balance, spent at checkout across
// as many orders as it lasts. Issued by the shop from the admin for now
// (sold in person or over WhatsApp); buying online comes with payments.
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
