import mongoose from 'mongoose';

const blockedScheduleSchema = new mongoose.Schema(
  {
    panditUid: { type: String, required: true, index: true },
    date: { type: String, required: true, maxlength: 10 },
    blockAllDay: { type: Boolean, default: false },
    blockedSlots: { type: [String], default: [] },
    note: { type: String, default: '', maxlength: 120 },
    isPublic: { type: Boolean, default: true },
  },
  { timestamps: true }
);

blockedScheduleSchema.index({ panditUid: 1, date: 1 }, { unique: true });

export const BlockedScheduleModel =
  mongoose.models.BlockedSchedule ||
  mongoose.model('BlockedSchedule', blockedScheduleSchema);
