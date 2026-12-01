import { getMessaging } from 'firebase-admin/messaging';
import { ADMIN_EMAIL } from '../config/constants.js';
import { getFirebaseAdminApp } from '../middleware/auth.js';
import { PushTokenModel } from '../models/PushToken.js';
import { UserModel } from '../models/User.js';

const MAX_MULTICAST_TOKENS = 500;
const INVALID_TOKEN_CODES = new Set([
  'messaging/invalid-registration-token',
  'messaging/registration-token-not-registered',
]);

let lastPushWarningCode = '';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function getRecipientUids(recipientUid) {
  if (recipientUid !== 'admin') return [recipientUid];

  const adminUser = await UserModel.findOne({
    email: { $regex: `^${escapeRegex(ADMIN_EMAIL)}$`, $options: 'i' },
  })
    .select('uid')
    .lean();
  return adminUser?.uid ? [adminUser.uid] : [];
}

export async function sendPushNotification(notification) {
  try {
    const recipientUids = await getRecipientUids(notification.recipientUid);
    if (recipientUids.length === 0) return;

    const subscriptions = await PushTokenModel.find({
      uid: { $in: recipientUids },
    })
      .select('token')
      .lean();
    const tokens = [...new Set(subscriptions.map((subscription) => subscription.token))];
    if (tokens.length === 0) return;

    const messaging = getMessaging(getFirebaseAdminApp());
    for (let offset = 0; offset < tokens.length; offset += MAX_MULTICAST_TOKENS) {
      const batch = tokens.slice(offset, offset + MAX_MULTICAST_TOKENS);
      const result = await messaging.sendEachForMulticast({
        tokens: batch,
        data: {
          notificationId: String(notification._id),
          url: '/?notifications=1',
          title: String(notification.title || 'Purohitbaaje'),
          message: String(notification.message || 'You have a new notification.'),
        },
        webpush: {
          headers: { TTL: '86400' },
        },
      });

      const invalidTokens = result.responses
        .map((response, index) =>
          !response.success && INVALID_TOKEN_CODES.has(response.error?.code)
            ? batch[index]
            : null
        )
        .filter(Boolean);
      if (invalidTokens.length > 0) {
        await PushTokenModel.deleteMany({ token: { $in: invalidTokens } });
      }

      const failureCodes = [
        ...new Set(
          result.responses
            .filter((response) => !response.success)
            .map((response) => response.error?.code || 'unknown')
        ),
      ];
      if (failureCodes.length > 0) {
        const warningCode = failureCodes.join(',');
        if (lastPushWarningCode !== warningCode) {
          lastPushWarningCode = warningCode;
          console.warn('[Push] Delivery failed for some notification tokens:', warningCode);
        }
      } else {
        lastPushWarningCode = '';
      }
    }
  } catch (error) {
    const warningCode = error?.code || 'push_delivery_failed';
    if (lastPushWarningCode !== warningCode) {
      lastPushWarningCode = warningCode;
      console.warn('[Push] Could not send notification:', warningCode);
    }
  }
}
