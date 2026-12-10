import mongoose, { Schema, type Types } from 'mongoose';

export const GIFT_CARD_PURCHASE_STATUSES = ['awaiting_payment', 'paid'] as const;
export type GiftCardPurchaseStatus = (typeof GIFT_CARD_PURCHASE_STATUSES)[number];

// Who the card's email goes to: the person it's for, or the buyer (to print
// or pass on themselves).
export const GIFT_CARD_DELIVERY = ['recipient', 'buyer'] as const;
export type GiftCardDelivery = (typeof GIFT_CARD_DELIVERY)[number];

// A gift card being bought on the site. The card itself is issued once the
// payment is confirmed (by the checkout callback or Razorpay's webhook).
export interface GiftCardPurchaseAttrs {
  reference: string;
  amount: number;
  buyerName: string;
  buyerEmail: string;
  recipientName: string;
  recipientEmail: string | null;
  deliverTo: GiftCardDelivery;
  message: string;
  status: GiftCardPurchaseStatus;
  razorpayOrderId: string | null;
  paymentId: string | null;
  paidAt: Date | null;
  // The card issued for it; null until paid (or if issuing failed).
  giftCard: Types.ObjectId | null;
}

export interface GiftCardPurchaseLean extends GiftCardPurchaseAttrs {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const purchaseSchema = new Schema<GiftCardPurchaseAttrs>(
  {
    reference: { type: String, required: true, unique: true },
    amount: { type: Number, required: true, min: 1 },
    buyerName: { type: String, required: true, trim: true },
    buyerEmail: { type: String, required: true, trim: true, lowercase: true },
    recipientName: { type: String, trim: true, default: '' },
    recipientEmail: { type: String, trim: true, lowercase: true, default: null },
    deliverTo: { type: String, enum: GIFT_CARD_DELIVERY, required: true },
    message: { type: String, trim: true, default: '' },
    status: { type: String, enum: GIFT_CARD_PURCHASE_STATUSES, default: 'awaiting_payment' },
    razorpayOrderId: { type: String, default: null, index: true },
    paymentId: { type: String, default: null },
    paidAt: { type: Date, default: null },
    giftCard: { type: Schema.Types.ObjectId, ref: 'GiftCard', default: null },
  },
  { timestamps: true, versionKey: false }
);

const GiftCardPurchase = mongoose.model('GiftCardPurchase', purchaseSchema);

export default GiftCardPurchase;
