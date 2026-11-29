import express from 'express';
import { VALIDATION_LIMITS } from '../config/constants.js';
import { asString, requireAuth } from '../middleware/auth.js';
import { BlockedScheduleModel } from '../models/BlockedSchedule.js';
import { BookingModel } from '../models/Booking.js';
import { PanditModel } from '../models/Pandit.js';
import { UserModel } from '../models/User.js';
import { createNotificationRecord, serializeDoc } from '../utils/serialize.js';

const router = express.Router();

// Devotee's outgoing bookings
router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const bookings = await BookingModel.find({ userId: req.user.uid }).sort({
      createdAt: -1,
    });
    res.json({ bookings: bookings.map(serializeDoc) });
  } catch (err) {
    next(err);
  }
});

// Pandit's incoming booking requests
router.get('/incoming', requireAuth, async (req, res, next) => {
  try {
    const bookings = await BookingModel.find({ panditId: req.user.uid }).sort({
      createdAt: -1,
    });
    res.json({ bookings: bookings.map(serializeDoc) });
  } catch (err) {
    next(err);
  }
});

// Create a new Puja booking request
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user.uid;
    const panditId = asString(req.body?.panditId, 128);
    const serviceType = asString(
      req.body?.serviceType,
      VALIDATION_LIMITS.SERVICE_NAME_MAX
    );
    const scheduledDate = asString(req.body?.scheduledDate, 10);
    const timeSlot = asString(req.body?.timeSlot, VALIDATION_LIMITS.SLOT_NAME_MAX);
    const ceremonyAddress = asString(
      req.body?.ceremonyAddress,
      VALIDATION_LIMITS.CEREMONY_ADDRESS_MAX
    );
    const userPhone = asString(req.body?.userPhone, VALIDATION_LIMITS.PHONE_MAX);
    const notes = asString(req.body?.notes, VALIDATION_LIMITS.NOTES_MAX);

    if (!panditId || !serviceType || !timeSlot) {
      res.status(400).json({ error: 'Missing required booking details.' });
      return;
    }
    if (!VALIDATION_LIMITS.PHONE_PATTERN.test(userPhone)) {
      res.status(400).json({ error: 'Please enter a valid 7-20 digit phone number.' });
      return;
    }
    if (
      ceremonyAddress.length < VALIDATION_LIMITS.CEREMONY_ADDRESS_MIN ||
      ceremonyAddress.length > VALIDATION_LIMITS.CEREMONY_ADDRESS_MAX
    ) {
      res
        .status(400)
        .json({ error: 'Please enter a valid ceremony address (3-240 characters).' });
      return;
    }
    if (!VALIDATION_LIMITS.DATE_PATTERN.test(scheduledDate)) {
      res.status(400).json({ error: 'Please select a valid ceremony date.' });
      return;
    }

    const pandit = await PanditModel.findOne({ uid: panditId });
    if (!pandit || pandit.approvalStatus === 'rejected') {
      res.status(404).json({ error: 'Selected Pandit is unavailable.' });
      return;
    }

    // Respect Pandit's blocked dates / slots from calendar
    const blocked = await BlockedScheduleModel.findOne({
      panditUid: panditId,
      date: scheduledDate,
    });
    if (blocked?.blockAllDay) {
      res
        .status(409)
        .json({ error: 'Panditji marked this entire date as unavailable.' });
      return;
    }
    if (blocked?.blockedSlots?.includes(timeSlot)) {
      res
        .status(409)
        .json({ error: 'This muhurat slot is blocked on the selected date.' });
      return;
    }

    const userDoc = await UserModel.findOne({ uid: userId });
    const actorName = (
      userDoc?.displayName ||
      req.user.name ||
      req.user.email ||
      'Devotee'
    ).slice(0, VALIDATION_LIMITS.FULL_NAME_MAX);

    const created = await BookingModel.create({
      userId,
      userName: actorName,
      userPhone,
      userEmail: (req.user.email || '').slice(0, 120),
      panditId: pandit.uid,
      panditName: pandit.fullName.slice(0, VALIDATION_LIMITS.FULL_NAME_MAX),
      panditPhone: pandit.phone.slice(0, VALIDATION_LIMITS.PHONE_MAX),
      serviceType,
      scheduledDate,
      timeSlot,
      ceremonyAddress,
      notes,
      status: 'pending',
    });

    await createNotificationRecord({
      recipientUid: pandit.uid,
      actorUid: userId,
      actorName,
      type: 'booking_request',
      title: `New Puja Request: ${serviceType}`,
      message: `${actorName} requested ${serviceType} on ${scheduledDate} (${timeSlot}) at ${ceremonyAddress}.`,
      relatedId: String(created._id),
    });

    res.status(201).json({ booking: serializeDoc(created) });
  } catch (err) {
    next(err);
  }
});

// Update booking (devotee edit/cancel OR pandit status transition)
router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    const booking = await BookingModel.findById(req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }

    const uid = req.user.uid;
    const isDevotee = booking.userId === uid;
    const isPandit = booking.panditId === uid;
    if (!isDevotee && !isPandit) {
      res.status(403).json({ error: 'You do not have permission to update this booking.' });
      return;
    }

    const requestedStatus = asString(req.body?.status, 20);

    // Case 1: Pandit accepting, declining, or completing incoming booking
    if (isPandit && requestedStatus) {
      if (!['confirmed', 'cancelled', 'completed'].includes(requestedStatus)) {
        res.status(400).json({ error: 'Invalid status transition.' });
        return;
      }
      booking.status = requestedStatus;
      booking.completedBy = requestedStatus === 'completed' ? 'pandit' : null;
      await booking.save();

      const notifMap = {
        confirmed: {
          type: 'booking_approved',
          title: `Shubh Slot Approved: ${booking.serviceType}`,
          message: `${booking.panditName} approved your ${booking.serviceType} request for ${booking.scheduledDate} (${booking.timeSlot}).`,
        },
        cancelled: {
          type: 'booking_declined',
          title: `Request Declined: ${booking.serviceType}`,
          message: `${booking.panditName} could not accept your ${booking.serviceType} slot on ${booking.scheduledDate}.`,
        },
        completed: {
          type: 'booking_completed',
          title: `Puja Completed: ${booking.serviceType}`,
          message: `${booking.panditName} marked your ${booking.serviceType} ceremony on ${booking.scheduledDate} as completed.`,
        },
      };
      const meta = notifMap[requestedStatus];
      await createNotificationRecord({
        recipientUid: booking.userId,
        actorUid: uid,
        actorName: booking.panditName,
        type: meta.type,
        title: meta.title,
        message: meta.message,
        relatedId: String(booking._id),
      });

      res.json({ booking: serializeDoc(booking) });
      return;
    }

    // Case 2: Devotee cancelling booking
    if (isDevotee && requestedStatus === 'cancelled') {
      if (booking.status !== 'pending' && booking.status !== 'confirmed') {
        res.status(400).json({ error: 'Only pending or confirmed bookings can be cancelled.' });
        return;
      }
      booking.status = 'cancelled';
      await booking.save();

      await createNotificationRecord({
        recipientUid: booking.panditId,
        actorUid: uid,
        actorName: booking.userName,
        type: 'booking_cancelled',
        title: `Booking Cancelled: ${booking.serviceType}`,
        message: `${booking.userName} cancelled their ${booking.serviceType} request for ${booking.scheduledDate} (${booking.timeSlot}).`,
        relatedId: String(booking._id),
      });

      res.json({ booking: serializeDoc(booking) });
      return;
    }

    // Case 3: Devotee editing details of a pending booking
    if (isDevotee) {
      if (booking.status !== 'pending') {
        res.status(400).json({ error: 'Only pending bookings can be edited.' });
        return;
      }

      const serviceType =
        asString(req.body?.serviceType, VALIDATION_LIMITS.SERVICE_NAME_MAX) ||
        booking.serviceType;
      const scheduledDate =
        asString(req.body?.scheduledDate, 10) || booking.scheduledDate;
      const timeSlot =
        asString(req.body?.timeSlot, VALIDATION_LIMITS.SLOT_NAME_MAX) ||
        booking.timeSlot;
      const userPhone =
        asString(req.body?.userPhone, VALIDATION_LIMITS.PHONE_MAX) ||
        booking.userPhone;
      const ceremonyAddress =
        asString(req.body?.ceremonyAddress, VALIDATION_LIMITS.CEREMONY_ADDRESS_MAX) ||
        booking.ceremonyAddress;
      const notes =
        req.body?.notes !== undefined
          ? asString(req.body.notes, VALIDATION_LIMITS.NOTES_MAX)
          : booking.notes;

      if (!VALIDATION_LIMITS.PHONE_PATTERN.test(userPhone)) {
        res.status(400).json({ error: 'Please enter a valid 7-20 digit phone number.' });
        return;
      }
      if (
        ceremonyAddress.length < VALIDATION_LIMITS.CEREMONY_ADDRESS_MIN ||
        ceremonyAddress.length > VALIDATION_LIMITS.CEREMONY_ADDRESS_MAX
      ) {
        res.status(400).json({ error: 'Ceremony address must be 3-240 characters.' });
        return;
      }
      if (!VALIDATION_LIMITS.DATE_PATTERN.test(scheduledDate)) {
        res.status(400).json({ error: 'Invalid scheduled date.' });
        return;
      }

      const blocked = await BlockedScheduleModel.findOne({
        panditUid: booking.panditId,
        date: scheduledDate,
      });
      if (blocked?.blockAllDay || blocked?.blockedSlots?.includes(timeSlot)) {
        res.status(409).json({ error: 'Selected date/slot is unavailable for Panditji.' });
        return;
      }

      booking.serviceType = serviceType;
      booking.scheduledDate = scheduledDate;
      booking.timeSlot = timeSlot;
      booking.userPhone = userPhone;
      booking.ceremonyAddress = ceremonyAddress;
      booking.notes = notes;
      await booking.save();

      await createNotificationRecord({
        recipientUid: booking.panditId,
        actorUid: uid,
        actorName: booking.userName,
        type: 'booking_updated',
        title: `Booking Updated: ${serviceType}`,
        message: `${booking.userName} updated their request to ${scheduledDate} (${timeSlot}).`,
        relatedId: String(booking._id),
      });

      res.json({ booking: serializeDoc(booking) });
      return;
    }

    res.status(403).json({ error: 'Unauthorized booking update.' });
  } catch (err) {
    next(err);
  }
});

// Devotee: rate a booking after the Pandit marks it completed
router.post('/:id/review', requireAuth, async (req, res, next) => {
  try {
    const rating = req.body?.rating;
    const comment = asString(
      req.body?.comment,
      VALIDATION_LIMITS.REVIEW_COMMENT_MAX
    );
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be a whole number from 1 to 5.' });
      return;
    }

    const booking = await BookingModel.findById(req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (booking.userId !== req.user.uid) {
      res.status(403).json({ error: 'You cannot review this booking.' });
      return;
    }
    if (booking.status !== 'completed' || booking.completedBy === 'admin') {
      res.status(409).json({ error: 'Only a Pandit-completed booking can be reviewed.' });
      return;
    }
    if (booking.rating !== null && booking.rating !== undefined) {
      res.status(409).json({ error: 'This booking has already been rated.' });
      return;
    }

    const updated = await BookingModel.findOneAndUpdate(
      {
        _id: booking._id,
        userId: req.user.uid,
        status: 'completed',
        completedBy: { $ne: 'admin' },
        rating: null,
      },
      {
        $set: {
          rating,
          reviewComment: comment,
          reviewedAt: new Date(),
        },
      },
      { new: true, runValidators: true }
    );
    if (!updated) {
      res.status(409).json({ error: 'This booking has already been rated.' });
      return;
    }

    res.status(201).json({ booking: serializeDoc(updated) });
  } catch (err) {
    next(err);
  }
});

// Devotee: edit their review while the booking remains eligible
router.put('/:id/review', requireAuth, async (req, res, next) => {
  try {
    const rating = req.body?.rating;
    const comment = asString(
      req.body?.comment,
      VALIDATION_LIMITS.REVIEW_COMMENT_MAX
    );
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be a whole number from 1 to 5.' });
      return;
    }

    const booking = await BookingModel.findById(req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (booking.userId !== req.user.uid) {
      res.status(403).json({ error: 'You cannot edit this review.' });
      return;
    }
    if (booking.status !== 'completed' || booking.completedBy === 'admin') {
      res.status(409).json({ error: 'Only a Pandit-completed booking can be reviewed.' });
      return;
    }
    if (booking.rating === null || booking.rating === undefined) {
      res.status(409).json({ error: 'This booking does not have a review to edit.' });
      return;
    }

    const updated = await BookingModel.findOneAndUpdate(
      {
        _id: booking._id,
        userId: req.user.uid,
        status: 'completed',
        completedBy: { $ne: 'admin' },
        rating: { $gte: 1, $lte: 5 },
      },
      {
        $set: {
          rating,
          reviewComment: comment,
          reviewedAt: new Date(),
        },
      },
      { new: true, runValidators: true }
    );
    if (!updated) {
      res.status(409).json({ error: 'This review is no longer available to edit.' });
      return;
    }

    res.json({ booking: serializeDoc(updated) });
  } catch (err) {
    next(err);
  }
});

// Devotee: remove their review without deleting the booking
router.delete('/:id/review', requireAuth, async (req, res, next) => {
  try {
    const booking = await BookingModel.findById(req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (booking.userId !== req.user.uid) {
      res.status(403).json({ error: 'You cannot delete this review.' });
      return;
    }
    if (booking.status !== 'completed' || booking.completedBy === 'admin') {
      res.status(409).json({ error: 'Only a Pandit-completed booking review can be deleted.' });
      return;
    }
    if (booking.rating === null || booking.rating === undefined) {
      res.status(409).json({ error: 'This booking does not have a review to delete.' });
      return;
    }

    const updated = await BookingModel.findOneAndUpdate(
      {
        _id: booking._id,
        userId: req.user.uid,
        status: 'completed',
        completedBy: { $ne: 'admin' },
        rating: { $gte: 1, $lte: 5 },
      },
      {
        $set: {
          rating: null,
          reviewComment: '',
          reviewedAt: null,
        },
      },
      { new: true, runValidators: true }
    );
    if (!updated) {
      res.status(409).json({ error: 'This review is no longer available to delete.' });
      return;
    }

    res.json({ booking: serializeDoc(updated) });
  } catch (err) {
    next(err);
  }
});

// Delete booking permanently (devotee owner or pandit)
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const booking = await BookingModel.findById(req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (booking.userId !== req.user.uid && booking.panditId !== req.user.uid) {
      res.status(403).json({ error: 'You cannot delete this booking.' });
      return;
    }
    await BookingModel.deleteOne({ _id: booking._id });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
