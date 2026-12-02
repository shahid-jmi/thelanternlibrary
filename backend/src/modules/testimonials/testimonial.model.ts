import mongoose, { Schema, type Types } from 'mongoose';
import { localizedTextSchema, type LocalizedText } from '../../common/models/localizedText.js';

export interface TestimonialAttrs {
  quote: LocalizedText;
  // First name only — readers agree to be shown by first name and city.
  name: LocalizedText;
  city?: LocalizedText;
  // Drafts stay hidden from the homepage until published.
  isPublished: boolean;
}

export interface TestimonialLean extends TestimonialAttrs {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const testimonialSchema = new Schema<TestimonialAttrs>(
  {
    quote: { type: localizedTextSchema, required: true },
    name: { type: localizedTextSchema, required: true },
    city: { type: localizedTextSchema },
    isPublished: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

testimonialSchema.index({ isPublished: 1, createdAt: -1 });

const Testimonial = mongoose.model('Testimonial', testimonialSchema);

export default Testimonial;
