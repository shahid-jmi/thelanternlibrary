import mongoose, { Schema } from 'mongoose';

// An R2 photo that was replaced or removed, kept for a while before it is
// really deleted, so a mistake can be undone by putting the key back.
// `_id` is the R2 key. The image-cleanup job deletes it once `deleteAfter`
// has passed.
export interface PendingImageDeletionAttrs {
  _id: string;
  deleteAfter: Date;
  createdAt: Date;
}

const schema = new Schema<PendingImageDeletionAttrs>(
  {
    _id: { type: String, required: true },
    deleteAfter: { type: Date, required: true, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

const PendingImageDeletion = mongoose.model('PendingImageDeletion', schema);

export default PendingImageDeletion;
