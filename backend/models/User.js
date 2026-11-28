import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    uid: { type: String, required: true, unique: true, index: true },
    displayName: { type: String, required: true, maxlength: 100 },
    email: { type: String, required: true, maxlength: 120 },
    phone: { type: String, default: '', maxlength: 20 },
    photoURL: { type: String, default: '', maxlength: 500 },
  },
  { timestamps: true }
);

export const UserModel =
  mongoose.models.User || mongoose.model('User', userSchema);
