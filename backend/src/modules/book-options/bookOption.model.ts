import mongoose, { Schema, type Types } from 'mongoose';
import { localizedTextSchema, type LocalizedText } from '../../common/models/localizedText.js';
import {
  BOOK_OPTION_KINDS,
  BOOK_OPTION_SLUG_PATTERN,
  type BookOptionKind,
} from './bookOption.constants.js';

export interface BookOptionAttrs {
  kind: BookOptionKind;
  // What books store. Fixed once created, so books never point at a value
  // that was renamed away; the name is what changes.
  slug: string;
  name: LocalizedText;
  // Hidden options stay valid on the books that have them but aren't offered
  // in the book form or the shop's filters.
  isActive: boolean;
  // Lower first in dropdowns and filters.
  sortOrder: number;
}

export interface BookOptionLean extends BookOptionAttrs {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const bookOptionSchema = new Schema<BookOptionAttrs>(
  {
    kind: { type: String, enum: BOOK_OPTION_KINDS, required: true },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: BOOK_OPTION_SLUG_PATTERN,
    },
    name: { type: localizedTextSchema, required: true },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false }
);

bookOptionSchema.index({ kind: 1, slug: 1 }, { unique: true });

const BookOption = mongoose.model('BookOption', bookOptionSchema);

export default BookOption;
