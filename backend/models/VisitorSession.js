import mongoose from 'mongoose';

const visitorSessionSchema = new mongoose.Schema(
  {
    visitorId: {
      type: String,
      required: true,
      unique: true,
      match: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    },
    currentPage: { type: String, required: true },
    firstSeenAt: { type: Date, required: true },
    sessionStartedAt: { type: Date, required: true },
    lastSeenAt: { type: Date, required: true, index: true },
    lastPageViewAt: { type: Date, default: null },
    city: { type: String, default: '' },
    region: { type: String, default: '' },
    country: { type: String, default: '' },
    countryCode: { type: String, default: '' },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

visitorSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const VisitorSessionModel =
  mongoose.models.VisitorSession ||
  mongoose.model('VisitorSession', visitorSessionSchema);
