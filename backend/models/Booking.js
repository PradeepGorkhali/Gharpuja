import mongoose from 'mongoose';
import { VALIDATION_LIMITS } from '../config/constants.js';

const bookingSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true, maxlength: 100 },
    userPhone: { type: String, required: true, maxlength: 20 },
    userEmail: { type: String, default: '', maxlength: 120 },
    panditId: { type: String, required: true, index: true },
    panditName: { type: String, required: true, maxlength: 100 },
    panditPhone: { type: String, required: true, maxlength: 20 },
    serviceType: { type: String, required: true, maxlength: 80 },
    scheduledDate: { type: String, required: true, maxlength: 10 },
    timeSlot: { type: String, required: true, maxlength: 60 },
    ceremonyAddress: { type: String, required: true, maxlength: 240 },
    notes: { type: String, default: '', maxlength: 500 },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'completed', 'cancelled'],
      default: 'pending',
    },
    completedBy: { type: String, enum: ['pandit', 'admin'], default: null },
    rating: { type: Number, min: 1, max: 5, default: null },
    reviewComment: {
      type: String,
      default: '',
      maxlength: VALIDATION_LIMITS.REVIEW_COMMENT_MAX,
    },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const BookingModel =
  mongoose.models.Booking || mongoose.model('Booking', bookingSchema);
