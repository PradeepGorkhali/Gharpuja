import mongoose from 'mongoose';
import { VALIDATION_LIMITS } from '../config/constants.js';

const userSchema = new mongoose.Schema(
  {
    uid: { type: String, required: true, unique: true, index: true },
    displayName: { type: String, required: true, maxlength: 100 },
    email: { type: String, required: true, maxlength: 120 },
    phone: { type: String, default: '', maxlength: 20 },
    photoURL: {
      type: String,
      default: '',
      maxlength: VALIDATION_LIMITS.IMAGE_DATA_MAX,
    },
  },
  { timestamps: true }
);

export const UserModel =
  mongoose.models.User || mongoose.model('User', userSchema);
