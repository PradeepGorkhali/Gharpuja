import mongoose from 'mongoose';

const pushTokenSchema = new mongoose.Schema(
  {
    uid: { type: String, required: true, index: true },
    token: { type: String, required: true, unique: true, maxlength: 4096 },
  },
  { timestamps: true }
);

export const PushTokenModel =
  mongoose.models.PushToken ||
  mongoose.model('PushToken', pushTokenSchema);
