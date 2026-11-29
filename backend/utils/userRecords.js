import { BlockedScheduleModel } from '../models/BlockedSchedule.js';
import { BookingModel } from '../models/Booking.js';
import { NotificationModel } from '../models/Notification.js';
import { PanditModel } from '../models/Pandit.js';
import { PushTokenModel } from '../models/PushToken.js';
import { RitualPhotoModel } from '../models/RitualPhoto.js';
import { UserModel } from '../models/User.js';

export async function deleteUserRecords(uid) {
  await Promise.all([
    BookingModel.deleteMany({ userId: uid }),
    NotificationModel.deleteMany({ recipientUid: uid }),
    PushTokenModel.deleteMany({ uid }),
    RitualPhotoModel.deleteMany({ panditUid: uid }),
    BlockedScheduleModel.deleteMany({ panditUid: uid }),
    PanditModel.deleteOne({ uid }),
    UserModel.deleteOne({ uid }),
  ]);
}
