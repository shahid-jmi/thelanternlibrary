import mongoose, { Schema } from 'mongoose';

// The last rates fetched, one document. Kept in MongoDB rather than only in
// memory so a fresh Lambda container doesn't call the provider again: they
// change once a day, and the free endpoint rate-limits repeat callers.
export interface ExchangeRatesAttrs {
  _id: string;
  rates: Record<string, number>;
  // When the provider last updated the rates.
  updatedAt: Date;
  // When we fetched them.
  fetchedAt: Date;
}

const exchangeRatesSchema = new Schema<ExchangeRatesAttrs>(
  {
    _id: { type: String, required: true },
    rates: { type: Schema.Types.Mixed, required: true },
    updatedAt: { type: Date, required: true },
    fetchedAt: { type: Date, required: true },
  },
  { versionKey: false, timestamps: false }
);

const ExchangeRates = mongoose.model('ExchangeRates', exchangeRatesSchema);

export default ExchangeRates;
