import express from 'express';
import {
  DEFAULT_TIME_SLOTS,
  RITUAL_SERVICES,
  VALIDATION_LIMITS,
} from '../config/constants.js';
import {
  asBoolean,
  asNumber,
  asString,
  asStringArray,
  requireAdmin,
  requireAuth,
} from '../middleware/auth.js';
import { BlockedScheduleModel } from '../models/BlockedSchedule.js';
import { BookingModel } from '../models/Booking.js';
import { PanditModel } from '../models/Pandit.js';
import { RitualPhotoModel } from '../models/RitualPhoto.js';
import { UserModel } from '../models/User.js';
import { createNotificationRecord, serializeDoc } from '../utils/serialize.js';

const router = express.Router();

router.use(requireAuth, requireAdmin);

// Admin overview snapshot: all Pandits, Users, Bookings
router.get('/overview', async (_req, res, next) => {
  try {
    const [pandits, users, bookings] = await Promise.all([
      PanditModel.find({}).sort({ createdAt: -1 }),
      UserModel.find({}, { photoURL: 0 }).sort({ createdAt: -1 }),
      BookingModel.find({}).sort({ createdAt: -1 }),
    ]);

    res.json({
      pandits: pandits.map(serializeDoc),
      users: users.map(serializeDoc),
      bookings: bookings.map(serializeDoc),
    });
  } catch (err) {
    next(err);
  }
});

// Approve / reject Pandit profile
router.patch('/pandits/:uid/approval', async (req, res, next) => {
  try {
    const nextStatus = asString(req.body?.approvalStatus, 20);
    if (!['pending', 'approved', 'rejected'].includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid approvalStatus.' });
      return;
    }
    const updated = await PanditModel.findOneAndUpdate(
      { uid: req.params.uid, approvalStatus: { $ne: nextStatus } },
      {
        $set: {
          approvalStatus: nextStatus,
          ...(nextStatus === 'rejected' ? { isAvailable: false } : {}),
        },
      },
      { new: true }
    );
    if (!updated) {
      const current = await PanditModel.findOne({ uid: req.params.uid });
      if (!current) {
        res.status(404).json({ error: 'Pandit not found.' });
        return;
      }
      res.json({ pandit: serializeDoc(current), unchanged: true });
      return;
    }

    await createNotificationRecord({
      recipientUid: updated.uid,
      actorUid: req.user.uid,
      actorName: 'GharmaPuja Admin',
      type: nextStatus === 'approved' ? 'pandit_approved' : 'pandit_rejected',
      title:
        nextStatus === 'approved'
          ? 'Pandit Profile Approved'
          : 'Pandit Profile Needs Attention',
      message:
        nextStatus === 'approved'
          ? `Namaste ${updated.fullName}, your Vedic Pandit profile has been verified and approved by the Admin.`
          : `Namaste ${updated.fullName}, your Pandit profile was marked as rejected/paused by Admin. Please review your details.`,
      relatedId: updated.uid,
    });

    res.json({ pandit: serializeDoc(updated) });
  } catch (err) {
    next(err);
  }
});

// Edit Pandit record
router.put('/pandits/:uid', async (req, res, next) => {
  try {
    const phone = asString(req.body?.phone, VALIDATION_LIMITS.PHONE_MAX);
    if (!VALIDATION_LIMITS.PHONE_PATTERN.test(phone)) {
      res.status(400).json({ error: 'Please enter a valid 7-20 digit phone number.' });
      return;
    }

    const approvalStatus = asString(req.body?.approvalStatus, 20);
    if (!['pending', 'approved', 'rejected'].includes(approvalStatus)) {
      res.status(400).json({ error: 'Invalid approval status.' });
      return;
    }

    const services = asStringArray(
      req.body?.services,
      VALIDATION_LIMITS.SERVICES_MAX,
      VALIDATION_LIMITS.SERVICE_NAME_MAX
    );
    const availableSlots = asStringArray(
      req.body?.availableSlots,
      VALIDATION_LIMITS.SLOTS_MAX,
      VALIDATION_LIMITS.SLOT_NAME_MAX
    );

    const updated = await PanditModel.findOneAndUpdate(
      { uid: req.params.uid },
      {
        $set: {
          fullName: asString(req.body?.fullName, VALIDATION_LIMITS.FULL_NAME_MAX),
          phone,
          address: asString(req.body?.address, VALIDATION_LIMITS.ADDRESS_MAX),
          experienceYears: Math.max(
            0,
            Math.min(80, Math.round(asNumber(req.body?.experienceYears, 0)))
          ),
          bio: asString(req.body?.bio, VALIDATION_LIMITS.BIO_MAX),
          approvalStatus,
          isAvailable: asBoolean(req.body?.isAvailable, true),
          gpsEnabled: asBoolean(req.body?.gpsEnabled, false),
          lat: asNumber(req.body?.lat, 28.6139),
          lng: asNumber(req.body?.lng, 77.209),
          services: services.length > 0 ? services : [RITUAL_SERVICES[0]],
          availableSlots:
            availableSlots.length > 0 ? availableSlots : [DEFAULT_TIME_SLOTS[0]],
        },
      },
      { new: true }
    );

    if (!updated) {
      res.status(404).json({ error: 'Pandit not found.' });
      return;
    }
    res.json({ pandit: serializeDoc(updated) });
  } catch (err) {
    next(err);
  }
});

// Delete Pandit record + photos + blocked schedules
router.delete('/pandits/:uid', async (req, res, next) => {
  try {
    const uid = req.params.uid;
    await Promise.all([
      RitualPhotoModel.deleteMany({ panditUid: uid }),
      BlockedScheduleModel.deleteMany({ panditUid: uid }),
      PanditModel.deleteOne({ uid }),
    ]);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// Edit User record
router.put('/users/:uid', async (req, res, next) => {
  try {
    const displayName = asString(
      req.body?.displayName,
      VALIDATION_LIMITS.DISPLAY_NAME_MAX
    );
    const phone = asString(req.body?.phone, VALIDATION_LIMITS.PHONE_MAX);
    if (phone && !VALIDATION_LIMITS.PHONE_PATTERN.test(phone)) {
      res.status(400).json({ error: 'User phone must be 7-20 valid digits or empty.' });
      return;
    }

    const updated = await UserModel.findOneAndUpdate(
      { uid: req.params.uid },
      {
        $set: {
          ...(displayName ? { displayName } : {}),
          phone,
        },
      },
      { new: true }
    );
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: serializeDoc(updated) });
  } catch (err) {
    next(err);
  }
});

// Delete User record
router.delete('/users/:uid', async (req, res, next) => {
  try {
    await UserModel.deleteOne({ uid: req.params.uid });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// Update Booking status as Admin
router.patch('/bookings/:id/status', async (req, res, next) => {
  try {
    const nextStatus = asString(req.body?.status, 20);
    if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid booking status.' });
      return;
    }

    const booking = await BookingModel.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          status: nextStatus,
          completedBy: nextStatus === 'completed' ? 'admin' : null,
        },
      },
      { new: true }
    );
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }

    const notifType =
      nextStatus === 'confirmed'
        ? 'booking_approved'
        : nextStatus === 'completed'
        ? 'booking_completed'
        : 'booking_declined';

    await createNotificationRecord({
      recipientUid: booking.userId,
      actorUid: req.user.uid,
      actorName: 'GharmaPuja Admin',
      type: notifType,
      title: `Booking ${nextStatus}`,
      message: `Admin updated your ${booking.serviceType} booking with ${booking.panditName} on ${booking.scheduledDate} to "${nextStatus}".`,
      relatedId: String(booking._id),
    });

    res.json({ booking: serializeDoc(booking) });
  } catch (err) {
    next(err);
  }
});

// Edit Booking details as Admin
router.put('/bookings/:id', async (req, res, next) => {
  try {
    const userPhone = asString(req.body?.userPhone, VALIDATION_LIMITS.PHONE_MAX);
    if (!VALIDATION_LIMITS.PHONE_PATTERN.test(userPhone)) {
      res.status(400).json({ error: 'Booking phone number must be 7-20 digits.' });
      return;
    }

    const status = asString(req.body?.status, 20);
    if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(status)) {
      res.status(400).json({ error: 'Invalid booking status.' });
      return;
    }

    const updated = await BookingModel.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          serviceType: asString(
            req.body?.serviceType,
            VALIDATION_LIMITS.SERVICE_NAME_MAX
          ),
          scheduledDate: asString(req.body?.scheduledDate, 10),
          timeSlot: asString(req.body?.timeSlot, VALIDATION_LIMITS.SLOT_NAME_MAX),
          ceremonyAddress: asString(
            req.body?.ceremonyAddress,
            VALIDATION_LIMITS.CEREMONY_ADDRESS_MAX
          ),
          userPhone,
          notes: asString(req.body?.notes, VALIDATION_LIMITS.NOTES_MAX),
          status,
        },
      },
      { new: true }
    );
    if (!updated) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    res.json({ booking: serializeDoc(updated) });
  } catch (err) {
    next(err);
  }
});

// Delete Booking as Admin
router.delete('/bookings/:id', async (req, res, next) => {
  try {
    await BookingModel.deleteOne({ _id: req.params.id });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// Send Admin broadcast or direct notification
router.post('/notifications', async (req, res, next) => {
  try {
    const recipient = asString(req.body?.recipient, 128);
    const title = asString(req.body?.title, VALIDATION_LIMITS.NOTIF_TITLE_MAX);
    const message = asString(req.body?.message, VALIDATION_LIMITS.NOTIF_MESSAGE_MAX);

    if (!recipient || !title || !message) {
      res.status(400).json({ error: 'Recipient, title, and message are required.' });
      return;
    }

    if (recipient === 'ALL_PANDITS') {
      const pandits = await PanditModel.find({}, { uid: 1 });
      await Promise.all(
        pandits.map((p) =>
          createNotificationRecord({
            recipientUid: p.uid,
            actorUid: req.user.uid,
            actorName: 'GharmaPuja Admin',
            type: 'admin_notice',
            title,
            message,
          })
        )
      );
      res.json({ sentCount: pandits.length });
      return;
    }

    if (recipient === 'ALL_USERS') {
      const users = await UserModel.find({}, { uid: 1 });
      await Promise.all(
        users.map((u) =>
          createNotificationRecord({
            recipientUid: u.uid,
            actorUid: req.user.uid,
            actorName: 'GharmaPuja Admin',
            type: 'admin_notice',
            title,
            message,
          })
        )
      );
      res.json({ sentCount: users.length });
      return;
    }

    await createNotificationRecord({
      recipientUid: recipient,
      actorUid: req.user.uid,
      actorName: 'GharmaPuja Admin',
      type: 'admin_notice',
      title,
      message,
    });
    res.json({ sentCount: 1 });
  } catch (err) {
    next(err);
  }
});

export default router;
