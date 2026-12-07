import mongoose, { Schema, type Types } from 'mongoose';

export interface RegistrationAttrs {
  gathering: Types.ObjectId;
  name: string;
  phone: string;
  // Digits only — used to stop the same number registering twice.
  phoneKey: string;
  email?: string;
  seats: number;
  note?: string;
}

export interface RegistrationLean extends RegistrationAttrs {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const registrationSchema = new Schema<RegistrationAttrs>(
  {
    gathering: { type: Schema.Types.ObjectId, ref: 'Gathering', required: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    phoneKey: { type: String, required: true },
    email: { type: String, trim: true, lowercase: true },
    seats: { type: Number, required: true, min: 1 },
    note: { type: String, trim: true },
  },
  { timestamps: true, versionKey: false }
);

registrationSchema.index({ gathering: 1, phoneKey: 1 }, { unique: true });
registrationSchema.index({ gathering: 1, createdAt: -1 });

const GatheringRegistration = mongoose.model('GatheringRegistration', registrationSchema);

export default GatheringRegistration;
