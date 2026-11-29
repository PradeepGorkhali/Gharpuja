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
  optionalAuth,
  requireAuth,
} from '../middleware/auth.js';
import { BlockedScheduleModel } from '../models/BlockedSchedule.js';
import { BookingModel } from '../models/Booking.js';
import { PanditModel } from '../models/Pandit.js';
import { RitualPhotoModel } from '../models/RitualPhoto.js';
import { UserModel } from '../models/User.js';
import { sanitizePhotoUrl } from '../utils/photo.js';
import { createNotificationRecord, serializeDoc } from '../utils/serialize.js';
import { isWithinNepalBounds } from '../utils/geo.js';

const router = express.Router();
const DEFAULT_PANDIT_LOCATION = { lat: 27.3, lng: 87.15 };

async function getRatingSummaries(panditUids) {
  if (panditUids.length === 0) return new Map();
  const summaries = await BookingModel.aggregate([
    {
      $match: {
        panditId: { $in: panditUids },
        status: 'completed',
        rating: { $gte: 1, $lte: 5 },
      },
    },
    {
      $group: {
        _id: '$panditId',
        ratingAverage: { $avg: '$rating' },
        ratingCount: { $sum: 1 },
      },
    },
  ]);
  return new Map(summaries.map((summary) => [summary._id, summary]));
}

// Public: list all currently available non-rejected Pandits
router.get('/', async (_req, res, next) => {
  try {
    const docs = await PanditModel.find({
      isAvailable: true,
      approvalStatus: { $ne: 'rejected' },
    }).sort({ updatedAt: -1 });

    const serialized = docs.map(serializeDoc);
    const users = await UserModel.find(
      { uid: { $in: serialized.map((pandit) => pandit.uid) } },
      { uid: 1, photoURL: 1 }
    );
    const userPhotos = new Map(
      users.map((account) => [
        account.uid,
        sanitizePhotoUrl(account.photoURL),
      ])
    );
    const ratings = await getRatingSummaries(serialized.map((pandit) => pandit.uid));
    serialized.forEach((pandit) => {
      pandit.photoURL = userPhotos.get(pandit.uid) || '';
      const summary = ratings.get(pandit.uid);
      pandit.ratingAverage = summary?.ratingAverage || 0;
      pandit.ratingCount = summary?.ratingCount || 0;
    });

    res.json({ pandits: serialized });
  } catch (err) {
    next(err);
  }
});

// Authenticated: get signed-in user's own Pandit profile (even if unavailable)
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const doc = await PanditModel.findOne({ uid: req.user.uid });
    const pandit = serializeDoc(doc);
    if (pandit) {
      pandit.photoURL = sanitizePhotoUrl(req.user.picture);
      const ratings = await getRatingSummaries([pandit.uid]);
      const summary = ratings.get(pandit.uid);
      pandit.ratingAverage = summary?.ratingAverage || 0;
      pandit.ratingCount = summary?.ratingCount || 0;
    }
    res.json({ pandit });
  } catch (err) {
    next(err);
  }
});

// Authenticated: create or update signed-in user's Pandit profile
router.put('/me', requireAuth, async (req, res, next) => {
  try {
    const uid = req.user.uid;
    const fullName = asString(req.body?.fullName, VALIDATION_LIMITS.FULL_NAME_MAX);
    const phone = asString(req.body?.phone, VALIDATION_LIMITS.PHONE_MAX);
    const address = asString(req.body?.address, VALIDATION_LIMITS.ADDRESS_MAX);
    const bio = asString(req.body?.bio, VALIDATION_LIMITS.BIO_MAX);
    const experienceYears = Math.max(
      0,
      Math.min(80, Math.round(asNumber(req.body?.experienceYears, 0)))
    );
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
    const isAvailable = asBoolean(req.body?.isAvailable, true);
    const gpsEnabled = asBoolean(req.body?.gpsEnabled, false);
    const lat = asNumber(req.body?.lat, DEFAULT_PANDIT_LOCATION.lat);
    const lng = asNumber(req.body?.lng, DEFAULT_PANDIT_LOCATION.lng);
    const photoURL = sanitizePhotoUrl(req.user.picture);

    if (
      fullName.length < VALIDATION_LIMITS.FULL_NAME_MIN ||
      fullName.length > VALIDATION_LIMITS.FULL_NAME_MAX
    ) {
      res.status(400).json({ error: 'Full name must be 2-100 characters.' });
      return;
    }
    if (!VALIDATION_LIMITS.PHONE_PATTERN.test(phone)) {
      res.status(400).json({ error: 'Please enter a valid 7-20 digit phone number.' });
      return;
    }
    if (
      address.length < VALIDATION_LIMITS.ADDRESS_MIN ||
      address.length > VALIDATION_LIMITS.ADDRESS_MAX
    ) {
      res.status(400).json({ error: 'Service address must be 5-240 characters.' });
      return;
    }
    if (services.length === 0) {
      res.status(400).json({ error: 'Select at least one specialized service.' });
      return;
    }
    if (availableSlots.length === 0) {
      res.status(400).json({ error: 'Select at least one available time slot.' });
      return;
    }
    if (!isWithinNepalBounds(lat, lng)) {
      res.status(400).json({ error: 'Pandit location must be within Nepal.' });
      return;
    }

    const existing = await PanditModel.findOne({ uid });
    if (existing) {
      const updated = await PanditModel.findOneAndUpdate(
        { uid },
        {
          $set: {
            fullName,
            phone,
            address,
            bio,
            experienceYears,
            services,
            availableSlots,
            isAvailable,
            gpsEnabled,
            lat,
            lng,
            photoURL,
          },
        },
        { new: true }
      );
      res.json({ pandit: serializeDoc(updated), isNew: false });
      return;
    }

    const created = await PanditModel.create({
      uid,
      fullName,
      phone,
      address,
      bio,
      experienceYears,
      services: services.length ? services : [RITUAL_SERVICES[0]],
      availableSlots: availableSlots.length ? availableSlots : [DEFAULT_TIME_SLOTS[0]],
      approvalStatus: 'pending',
      isAvailable,
      gpsEnabled,
      lat,
      lng,
      photoURL,
    });

    await createNotificationRecord({
      recipientUid: 'admin',
      actorUid: uid,
      actorName: fullName,
      type: 'pandit_pending_approval',
      title: `New Pandit Registration: ${fullName}`,
      message: `${fullName} (${phone}) registered from ${address} and is ready for review.`,
      relatedId: uid,
    });

    res.status(201).json({ pandit: serializeDoc(created), isNew: true });
  } catch (err) {
    next(err);
  }
});

// Authenticated: quick status & GPS coordinate update for own Pandit profile
router.patch('/me/status', requireAuth, async (req, res, next) => {
  try {
    const uid = req.user.uid;
    const existing = await PanditModel.findOne({ uid });
    if (!existing) {
      res.status(404).json({ error: 'Pandit profile not found.' });
      return;
    }

    const updateFields = {};
    if (typeof req.body?.isAvailable === 'boolean') {
      updateFields.isAvailable = req.body.isAvailable;
    }
    if (typeof req.body?.gpsEnabled === 'boolean') {
      updateFields.gpsEnabled = req.body.gpsEnabled;
    }
    const hasCoordinates =
      req.body?.lat !== undefined || req.body?.lng !== undefined;
    const lat = hasCoordinates ? Number(req.body?.lat) : existing.lat;
    const lng = hasCoordinates ? Number(req.body?.lng) : existing.lng;
    if (hasCoordinates) {
      if (!isWithinNepalBounds(lat, lng)) {
        res.status(400).json({ error: 'Pandit location must be within Nepal.' });
        return;
      }
      updateFields.lat = lat;
      updateFields.lng = lng;
    }
    if (
      req.body?.gpsEnabled === true &&
      !isWithinNepalBounds(lat, lng)
    ) {
      res.status(400).json({ error: 'Pandit location must be within Nepal.' });
      return;
    }

    const updated = await PanditModel.findOneAndUpdate(
      { uid },
      { $set: updateFields },
      { new: true }
    );
    res.json({ pandit: serializeDoc(updated) });
  } catch (err) {
    next(err);
  }
});

// Authenticated: delete own Pandit profile and associated ritual photos/calendar
router.delete('/me', requireAuth, async (req, res, next) => {
  try {
    const uid = req.user.uid;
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

// Public: list recent ratings and comments for a Pandit profile
router.get('/:panditUid/reviews', async (req, res, next) => {
  try {
    const panditUid = asString(req.params.panditUid, 128);
    const [ratings, reviews] = await Promise.all([
      getRatingSummaries([panditUid]),
      BookingModel.find({
        panditId: panditUid,
        status: 'completed',
        rating: { $gte: 1, $lte: 5 },
      })
        .select('rating reviewComment reviewedAt')
        .sort({ reviewedAt: -1, createdAt: -1 })
        .limit(20)
        .lean(),
    ]);
    const summary = ratings.get(panditUid);
    res.json({
      ratingAverage: summary?.ratingAverage || 0,
      ratingCount: summary?.ratingCount || 0,
      reviews: reviews.map((review) => ({
        id: String(review._id),
        rating: review.rating,
        comment: review.reviewComment,
        createdAt: review.reviewedAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// Public / Owner: list ritual photos for a Pandit
router.get('/:panditUid/photos', optionalAuth, async (req, res, next) => {
  try {
    const panditUid = asString(req.params.panditUid, 128);
    const isOwner = req.user?.uid === panditUid;
    const filter = isOwner ? { panditUid } : { panditUid, isPublic: true };
    const photos = await RitualPhotoModel.find(filter).sort({ createdAt: -1 });
    res.json({ photos: photos.map(serializeDoc) });
  } catch (err) {
    next(err);
  }
});

// Authenticated: upload a ritual photo to own gallery
router.post('/me/photos', requireAuth, async (req, res, next) => {
  try {
    const uid = req.user.uid;
    const profile = await PanditModel.findOne({ uid });
    if (!profile) {
      res.status(400).json({ error: 'Save your Pandit profile first to upload photos.' });
      return;
    }

    const imageData = typeof req.body?.imageData === 'string' ? req.body.imageData : '';
    const serviceName = asString(
      req.body?.serviceName,
      VALIDATION_LIMITS.SERVICE_NAME_MAX
    );
    const caption =
      asString(req.body?.caption, VALIDATION_LIMITS.CAPTION_MAX) ||
      `${serviceName || 'Puja'} ceremony`;

    if (
      !imageData.startsWith('data:image/') ||
      imageData.length > VALIDATION_LIMITS.IMAGE_DATA_MAX
    ) {
      res.status(400).json({ error: 'Invalid or oversized compressed image.' });
      return;
    }

    const created = await RitualPhotoModel.create({
      panditUid: uid,
      imageData,
      caption,
      serviceName: serviceName || RITUAL_SERVICES[0],
      isPublic: true,
    });

    res.status(201).json({ photo: serializeDoc(created) });
  } catch (err) {
    next(err);
  }
});

// Authenticated: edit own ritual photo caption/service
router.patch('/me/photos/:photoId', requireAuth, async (req, res, next) => {
  try {
    const photo = await RitualPhotoModel.findOne({
      _id: req.params.photoId,
      panditUid: req.user.uid,
    });
    if (!photo) {
      res.status(404).json({ error: 'Ritual photo not found.' });
      return;
    }

    const caption = asString(req.body?.caption, VALIDATION_LIMITS.CAPTION_MAX);
    const serviceName = asString(
      req.body?.serviceName,
      VALIDATION_LIMITS.SERVICE_NAME_MAX
    );
    if (caption) photo.caption = caption;
    if (serviceName) photo.serviceName = serviceName;
    await photo.save();

    res.json({ photo: serializeDoc(photo) });
  } catch (err) {
    next(err);
  }
});

// Authenticated: delete own ritual photo
router.delete('/me/photos/:photoId', requireAuth, async (req, res, next) => {
  try {
    const result = await RitualPhotoModel.deleteOne({
      _id: req.params.photoId,
      panditUid: req.user.uid,
    });
    if (result.deletedCount === 0) {
      res.status(404).json({ error: 'Ritual photo not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// Public / Owner: list blocked dates & slots for a Pandit
router.get('/:panditUid/blocked-schedule', optionalAuth, async (req, res, next) => {
  try {
    const panditUid = asString(req.params.panditUid, 128);
    const isOwner = req.user?.uid === panditUid;
    const filter = isOwner ? { panditUid } : { panditUid, isPublic: true };
    const entries = await BlockedScheduleModel.find(filter).sort({ date: 1 });
    res.json({ entries: entries.map(serializeDoc) });
  } catch (err) {
    next(err);
  }
});

// Authenticated: upsert or clear blocked date/slot schedule for YYYY-MM-DD
router.put('/me/blocked-schedule/:date', requireAuth, async (req, res, next) => {
  try {
    const uid = req.user.uid;
    const date = asString(req.params.date, 10);
    if (!VALIDATION_LIMITS.DATE_PATTERN.test(date)) {
      res.status(400).json({ error: 'Date must be in YYYY-MM-DD format.' });
      return;
    }

    const profile = await PanditModel.findOne({ uid });
    if (!profile) {
      res.status(400).json({ error: 'Save your Pandit profile first.' });
      return;
    }

    const blockAllDay = asBoolean(req.body?.blockAllDay, false);
    const blockedSlots = asStringArray(
      req.body?.blockedSlots,
      VALIDATION_LIMITS.SLOTS_MAX,
      VALIDATION_LIMITS.SLOT_NAME_MAX
    );
    const note = asString(req.body?.note, VALIDATION_LIMITS.BLOCK_NOTE_MAX);

    if (!blockAllDay && blockedSlots.length === 0) {
      await BlockedScheduleModel.deleteOne({ panditUid: uid, date });
      res.json({ entry: null, deleted: true });
      return;
    }

    const entry = await BlockedScheduleModel.findOneAndUpdate(
      { panditUid: uid, date },
      {
        $set: {
          panditUid: uid,
          date,
          blockAllDay,
          blockedSlots,
          note,
          isPublic: true,
        },
      },
      { new: true, upsert: true }
    );

    res.json({ entry: serializeDoc(entry) });
  } catch (err) {
    next(err);
  }
});

// Authenticated: clear blocked schedule for a specific date
router.delete('/me/blocked-schedule/:date', requireAuth, async (req, res, next) => {
  try {
    const date = asString(req.params.date, 10);
    await BlockedScheduleModel.deleteOne({ panditUid: req.user.uid, date });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
