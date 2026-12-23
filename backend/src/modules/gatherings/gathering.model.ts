import mongoose, { Schema, type Types } from 'mongoose';
import { localizedTextSchema, type LocalizedText } from '../../common/models/localizedText.js';

export interface GatheringAttrs {
  title: LocalizedText;
  description?: LocalizedText;
  venue: LocalizedText;
  startsAt: Date;
  // Total seats. Required for new and edited gatherings; unset (no limit) only
  // on ones saved before that.
  capacity?: number;
  // Live = shown on the homepage and taking registrations. At most one
  // gathering is live at a time (enforced in the service).
  isLive: boolean;
}

export interface GatheringLean extends GatheringAttrs {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const gatheringSchema = new Schema<GatheringAttrs>(
  {
    title: { type: localizedTextSchema, required: true },
    description: { type: localizedTextSchema },
    venue: { type: localizedTextSchema, required: true },
    startsAt: { type: Date, required: true },
    capacity: { type: Number, min: 1 },
    isLive: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false }
);

gatheringSchema.index({ isLive: 1 });
gatheringSchema.index({ startsAt: -1 });

const Gathering = mongoose.model('Gathering', gatheringSchema);

export default Gathering;
