import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    recipientUid: { type: String, required: true, index: true },
    actorUid: { type: String, required: true },
    actorName: { type: String, required: true, maxlength: 100 },
    type: {
      type: String,
      enum: [
        'booking_request',
        'booking_approved',
        'booking_declined',
        'booking_completed',
        'booking_cancelled',
        'booking_updated',
        'pandit_pending_approval',
        'pandit_approved',
        'pandit_rejected',
        'admin_notice',
        'blog_like',
        'blog_comment',
        'blog_rating',
      ],
      required: true,
    },
    title: { type: String, required: true, maxlength: 120 },
    message: { type: String, required: true, maxlength: 400 },
    relatedId: { type: String, default: '', maxlength: 128 },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const NotificationModel =
  mongoose.models.Notification ||
  mongoose.model('Notification', notificationSchema);
