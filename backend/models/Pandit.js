import mongoose from 'mongoose';

const panditSchema = new mongoose.Schema(
  {
    uid: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, required: true, maxlength: 100 },
    address: { type: String, required: true, maxlength: 240 },
    phone: { type: String, required: true, maxlength: 20 },
    services: { type: [String], required: true, default: [] },
    availableSlots: { type: [String], required: true, default: [] },
    experienceYears: { type: Number, default: 0, min: 0, max: 80 },
    bio: { type: String, default: '', maxlength: 500 },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    isAvailable: { type: Boolean, default: true, index: true },
    gpsEnabled: { type: Boolean, default: false },
    lat: { type: Number, required: true, default: 28.6139 },
    lng: { type: Number, required: true, default: 77.209 },
    photoURL: { type: String, default: '', maxlength: 350000 },
  },
  { timestamps: true }
);

export const PanditModel =
  mongoose.models.Pandit || mongoose.model('Pandit', panditSchema);
