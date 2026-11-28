import express from 'express';
import { VALIDATION_LIMITS } from '../config/constants.js';
import { asString, requireAuth } from '../middleware/auth.js';
import { BlockedScheduleModel } from '../models/BlockedSchedule.js';
import { BookingModel } from '../models/Booking.js';
import { NotificationModel } from '../models/Notification.js';
import { PanditModel } from '../models/Pandit.js';
import { PushTokenModel } from '../models/PushToken.js';
import { RitualPhotoModel } from '../models/RitualPhoto.js';
import { UserModel } from '../models/User.js';
import { sanitizePhotoUrl } from '../utils/photo.js';
import { serializeDoc } from '../utils/serialize.js';

const router = express.Router();

// Sync signed-in Google user to MongoDB
router.post('/sync', requireAuth, async (req, res, next) => {
  try {
    const uid = req.user.uid;
    const existing = await UserModel.findOne({ uid });
    if (existing) {
      const photoURL = sanitizePhotoUrl(req.user.picture);
      if (existing.photoURL !== photoURL) {
        existing.photoURL = photoURL;
        await existing.save();
      }
      res.json({ user: serializeDoc(existing) });
      return;
    }

    const displayName =
      asString(req.body?.displayName, VALIDATION_LIMITS.DISPLAY_NAME_MAX) ||
      req.user.name ||
      req.user.email ||
      'User';
    const photoURL = sanitizePhotoUrl(req.user.picture);

    const created = await UserModel.create({
      uid,
      displayName: displayName.slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX),
      email: (req.user.email || '').slice(0, 120),
      photoURL,
      phone: '',
    });

    res.status(201).json({ user: serializeDoc(created) });
  } catch (err) {
    next(err);
  }
});

// Update current signed-in user's profile
router.put('/me', requireAuth, async (req, res, next) => {
  try {
    const cleanName = asString(
      req.body?.displayName,
      VALIDATION_LIMITS.DISPLAY_NAME_MAX
    );
    const cleanPhone = asString(req.body?.phone, VALIDATION_LIMITS.PHONE_MAX);

    if (!cleanName) {
      res.status(400).json({ error: 'Display name is required.' });
      return;
    }
    if (cleanPhone && !VALIDATION_LIMITS.PHONE_PATTERN.test(cleanPhone)) {
      res
        .status(400)
        .json({ error: 'Please enter a valid 7-20 digit phone number or leave it blank.' });
      return;
    }

    const update = {
      $set: {
        displayName: cleanName,
        phone: cleanPhone,
        email: (req.user.email || '').slice(0, 120),
      },
    };
    const updated = await UserModel.findOneAndUpdate(
      { uid: req.user.uid },
      update,
      { new: true, upsert: true }
    );

    res.json({ user: serializeDoc(updated) });
  } catch (err) {
    next(err);
  }
});

// Permanently delete all current user's account records
router.delete('/me', requireAuth, async (req, res, next) => {
  try {
    const uid = req.user.uid;
    await Promise.all([
      BookingModel.deleteMany({ userId: uid }),
      NotificationModel.deleteMany({ recipientUid: uid }),
      PushTokenModel.deleteMany({ uid }),
      RitualPhotoModel.deleteMany({ panditUid: uid }),
      BlockedScheduleModel.deleteMany({ panditUid: uid }),
      PanditModel.deleteOne({ uid }),
      UserModel.deleteOne({ uid }),
    ]);

    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
