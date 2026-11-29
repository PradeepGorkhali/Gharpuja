import { VALIDATION_LIMITS } from '../config/constants.js';
import { NotificationModel } from '../models/Notification.js';
import { sendPushNotification } from './pushNotifications.js';

export function serializeDoc(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const id = obj._id ? String(obj._id) : obj.id;
  delete obj._id;
  delete obj.__v;
  return {
    ...obj,
    id,
  };
}

export async function createNotificationRecord({
  recipientUid,
  actorUid,
  actorName,
  type,
  title,
  message,
  relatedId = '',
}) {
  try {
    const notification = await NotificationModel.create({
      recipientUid: String(recipientUid || '').slice(0, 128),
      actorUid: String(actorUid || '').slice(0, 128),
      actorName: (String(actorName || '').trim() || 'Purohitbaaje').slice(0, 100),
      type,
      title:
        String(title || '').trim().slice(0, VALIDATION_LIMITS.NOTIF_TITLE_MAX) ||
        'Update',
      message:
        String(message || '').trim().slice(0, VALIDATION_LIMITS.NOTIF_MESSAGE_MAX) ||
        'Activity update',
      relatedId: String(relatedId || '').slice(0, 128),
      isRead: false,
    });
    await sendPushNotification(notification);
  } catch (err) {
    console.warn('Could not create or deliver notification:', err?.message || err);
  }
}
