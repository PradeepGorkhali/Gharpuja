import mongoose from 'mongoose';

const ritualPhotoSchema = new mongoose.Schema(
  {
    panditUid: { type: String, required: true, index: true },
    imageData: { type: String, required: true, maxlength: 260000 },
    caption: { type: String, required: true, maxlength: 120 },
    serviceName: { type: String, required: true, maxlength: 80 },
    isPublic: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const RitualPhotoModel =
  mongoose.models.RitualPhoto || mongoose.model('RitualPhoto', ritualPhotoSchema);
