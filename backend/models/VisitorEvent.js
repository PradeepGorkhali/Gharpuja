import mongoose from 'mongoose';

const visitorEventSchema = new mongoose.Schema(
  {
    visitorId: {
      type: String,
      required: true,
      match: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    },
    page: { type: String, required: true },
    city: { type: String, default: '' },
    region: { type: String, default: '' },
    country: { type: String, default: '' },
    countryCode: { type: String, default: '' },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

visitorEventSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
visitorEventSchema.index({ createdAt: -1 });

export const VisitorEventModel =
  mongoose.models.VisitorEvent ||
  mongoose.model('VisitorEvent', visitorEventSchema);
