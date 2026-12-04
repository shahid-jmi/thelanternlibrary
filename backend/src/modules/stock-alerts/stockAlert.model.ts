import mongoose, { Schema, type Types } from 'mongoose';
import { ITEM_TYPES, type ItemType } from '../../common/constants/catalog.js';

// "Email me when this is back": one row per person per item, until the
// email goes out (notifiedAt set). Signing up again later makes a new row.
export interface StockAlertAttrs {
  itemType: ItemType;
  item: Types.ObjectId;
  email: string;
  customer: Types.ObjectId | null;
  notifiedAt: Date | null;
}

export interface StockAlertLean extends StockAlertAttrs {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const stockAlertSchema = new Schema<StockAlertAttrs>(
  {
    itemType: { type: String, enum: ITEM_TYPES, required: true },
    item: { type: Schema.Types.ObjectId, required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    customer: { type: Schema.Types.ObjectId, ref: 'Customer', default: null },
    notifiedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false }
);

// At most one waiting alert per email per item.
stockAlertSchema.index(
  { itemType: 1, item: 1, email: 1 },
  { unique: true, partialFilterExpression: { notifiedAt: null } }
);

const StockAlert = mongoose.model('StockAlert', stockAlertSchema);

export default StockAlert;
