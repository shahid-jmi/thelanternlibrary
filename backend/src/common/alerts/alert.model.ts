import mongoose, { Schema } from 'mongoose';

// One row per problem the shop has been told about, so a job that runs every
// few minutes raises each alert once rather than on every run. `_id` is the
// alert's key (for example "payment-unmatched:pay_123").
export interface AlertAttrs {
  _id: string;
  subject: string;
  createdAt: Date;
}

const alertSchema = new Schema<AlertAttrs>(
  {
    _id: { type: String, required: true },
    subject: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

const Alert = mongoose.model('Alert', alertSchema);

export default Alert;
