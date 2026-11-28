import mongoose from 'mongoose';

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
  },
  { timestamps: true }
);

export const BookingModel =
  mongoose.models.Booking || mongoose.model('Booking', bookingSchema);
