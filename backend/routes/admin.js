import express from 'express';
import mongoose from 'mongoose';
import {
  ADMIN_EMAIL,
  DEFAULT_TIME_SLOTS,
  RITUAL_SERVICES,
  VALIDATION_LIMITS,
} from '../config/constants.js';
import {
  asBoolean,
  asNumber,
  asString,
  asStringArray,
  getFirebaseAdminAuth,
  requireAdmin,
  requireAuth,
} from '../middleware/auth.js';
import { BlockedScheduleModel } from '../models/BlockedSchedule.js';
import { BookingModel } from '../models/Booking.js';
import { NotificationModel } from '../models/Notification.js';
import { PanditModel } from '../models/Pandit.js';
import { PushTokenModel } from '../models/PushToken.js';
import { RitualPhotoModel } from '../models/RitualPhoto.js';
import { UserModel } from '../models/User.js';
import { BlogCommentModel } from '../models/BlogComment.js';
import { BlogInteractionModel } from '../models/BlogInteraction.js';
import { BlogPostModel } from '../models/BlogPost.js';
import { KarmakandaCommentModel } from '../models/KarmakandaComment.js';
import { KarmakandaArticleModel } from '../models/KarmakandaArticle.js';
import { KarmakandaInteractionModel } from '../models/KarmakandaInteraction.js';
import { VisitorEventModel } from '../models/VisitorEvent.js';
import { VisitorSessionModel } from '../models/VisitorSession.js';
import { createNotificationRecord, serializeDoc } from '../utils/serialize.js';
import { isWithinNepalBounds } from '../utils/geo.js';
import { deleteUserRecords } from '../utils/userRecords.js';
import { validateBlogPostInput } from '../utils/blogPosts.js';
import {
  validateKarmakandaArticleInput,
  validateKarmakandaCommentEditInput,
} from '../utils/karmakanda.js';

const router = express.Router();

router.use(requireAuth, requireAdmin);

function getAccountEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function getAccountPassword(value) {
  return typeof value === 'string' ? value : '';
}

function reportFirebaseAdminError(err, res, next) {
  if (err?.code === 'auth/email-already-exists') {
    res.status(409).json({ error: 'An account already exists for this email address.' });
    return true;
  }
  if (err?.code === 'auth/invalid-email') {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return true;
  }
  if (err?.code === 'auth/invalid-password') {
    res.status(400).json({ error: 'Password must be 8-128 characters.' });
    return true;
  }
  if (err?.code === 'auth/weak-password') {
    res.status(400).json({ error: 'Password does not meet Firebase password requirements.' });
    return true;
  }
  if (err?.code === 'auth/user-not-found') {
    res.status(404).json({ error: 'Firebase account not found.' });
    return true;
  }
  if (
    err?.code === 'auth/insufficient-permission' ||
    err?.code === 'app/invalid-credential'
  ) {
    res.status(503).json({
      error: 'Firebase Admin credentials are missing or lack account-management permission.',
    });
    return true;
  }
  next(err);
  return true;
}

async function rollbackFirebaseAccount(firebaseAuth, uid) {
  try {
    await firebaseAuth.deleteUser(uid);
  } catch (err) {
    console.error('Could not roll back Firebase account creation:', err);
  }
}

async function rollbackCreatedRecords(uid, removePandit) {
  if (removePandit) {
    try {
      await PanditModel.deleteOne({ uid });
    } catch (err) {
      console.error('Could not roll back created Pandit profile:', err);
    }
  }
  try {
    await UserModel.deleteOne({ uid });
  } catch (err) {
    console.error('Could not roll back created user profile:', err);
  }
}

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

router.get('/analytics', async (_req, res, next) => {
  try {
    const now = new Date();
    const activeSince = new Date(now.getTime() - 2 * 60 * 1000);
    const start24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const start7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const start30d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const summarizeEvents = (start) =>
      VisitorEventModel.aggregate([
        { $match: { createdAt: { $gte: start } } },
        {
          $group: {
            _id: null,
            pageViews: { $sum: 1 },
            visitors: { $addToSet: '$visitorId' },
          },
        },
        {
          $project: {
            _id: 0,
            pageViews: 1,
            visitors: { $size: '$visitors' },
          },
        },
      ]);

    const [
      activeSessions,
      activeVisitorCount,
      last24Hours,
      last7Days,
      last30Days,
      topPages,
      topLocations,
    ] = await Promise.all([
        VisitorSessionModel.find({ lastSeenAt: { $gte: activeSince } })
          .sort({ lastSeenAt: -1 })
          .limit(100)
          .select('visitorId currentPage city region country countryCode lastSeenAt')
          .lean(),
        VisitorSessionModel.countDocuments({ lastSeenAt: { $gte: activeSince } }),
        summarizeEvents(start24h),
        summarizeEvents(start7d),
        summarizeEvents(start30d),
        VisitorEventModel.aggregate([
          { $match: { createdAt: { $gte: start30d } } },
          {
            $group: {
              _id: '$page',
              pageViews: { $sum: 1 },
              visitors: { $addToSet: '$visitorId' },
            },
          },
          {
            $project: {
              _id: 0,
              page: '$_id',
              pageViews: 1,
              visitors: { $size: '$visitors' },
            },
          },
          { $sort: { pageViews: -1 } },
        ]),
        VisitorEventModel.aggregate([
          {
            $match: {
              createdAt: { $gte: start30d },
              $or: [
                { city: { $ne: '' } },
                { region: { $ne: '' } },
                { country: { $ne: '' } },
              ],
            },
          },
          {
            $group: {
              _id: {
                city: '$city',
                region: '$region',
                country: '$country',
                countryCode: '$countryCode',
              },
              pageViews: { $sum: 1 },
              visitors: { $addToSet: '$visitorId' },
            },
          },
          {
            $project: {
              _id: 0,
              city: '$_id.city',
              region: '$_id.region',
              country: '$_id.country',
              countryCode: '$_id.countryCode',
              pageViews: 1,
              visitors: { $size: '$visitors' },
            },
          },
          { $sort: { pageViews: -1 } },
          { $limit: 10 },
        ]),
      ]);

    res.json({
      refreshedAt: now,
      activeVisitors: activeSessions.map((session) => ({
        visitorId: session.visitorId.slice(-6),
        page: session.currentPage,
        city: session.city,
        region: session.region,
        country: session.country,
        countryCode: session.countryCode,
        lastSeenAt: session.lastSeenAt,
      })),
      metrics: {
        activeVisitors: activeVisitorCount,
        last24Hours: last24Hours[0] || { visitors: 0, pageViews: 0 },
        last7Days: last7Days[0] || { visitors: 0, pageViews: 0 },
        last30Days: last30Days[0] || { visitors: 0, pageViews: 0 },
      },
      topPages,
      topLocations,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/blogs', async (_req, res, next) => {
  try {
    const posts = await BlogPostModel.find({})
      .sort({ updatedAt: -1 })
      .limit(200)
      .lean();
    res.json({ posts });
  } catch (err) {
    next(err);
  }
});

router.post('/blogs', async (req, res, next) => {
  try {
    const validation = validateBlogPostInput(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const post = await BlogPostModel.create({
      ...validation.value,
      publishedAt: validation.value.isPublished ? new Date() : null,
    });
    res.status(201).json({ post });
  } catch (err) {
    next(err);
  }
});

router.put('/blogs/:id', async (req, res, next) => {
  try {
    const validation = validateBlogPostInput(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const post = await BlogPostModel.findById(req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Blog post not found.' });
      return;
    }

    const publishedAt = validation.value.isPublished
      ? post.publishedAt || new Date()
      : null;
    post.set({ ...validation.value, publishedAt });
    await post.save();
    res.json({ post });
  } catch (err) {
    next(err);
  }
});

router.delete('/blogs/:id', async (req, res, next) => {
  try {
    const post = await BlogPostModel.findByIdAndDelete(req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Blog post not found.' });
      return;
    }
    await Promise.all([
      BlogCommentModel.deleteMany({ postId: post._id }),
      BlogInteractionModel.deleteMany({ postId: post._id }),
    ]);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

router.get('/karmakanda', async (_req, res, next) => {
  try {
    const articles = await KarmakandaArticleModel.find({})
      .sort({ updatedAt: -1 })
      .limit(200)
      .lean();
    res.json({ articles });
  } catch (error) {
    next(error);
  }
});

router.get('/karmakanda/:id/comments', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid karmakanda article identifier.' });
      return;
    }
    const article = await KarmakandaArticleModel.findById(req.params.id).select('_id').lean();
    if (!article) {
      res.status(404).json({ error: 'Karmakanda article not found.' });
      return;
    }
    const comments = await KarmakandaCommentModel.find({ articleId: article._id })
      .select('authorName content createdAt')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    res.json({ comments });
  } catch (error) {
    next(error);
  }
});

router.put('/karmakanda/:id/comments/:commentId', async (req, res, next) => {
  try {
    const validation = validateKarmakandaCommentEditInput(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }
    if (
      !mongoose.isValidObjectId(req.params.id) ||
      !mongoose.isValidObjectId(req.params.commentId)
    ) {
      res.status(400).json({ error: 'Invalid karmakanda comment identifier.' });
      return;
    }

    const article = await KarmakandaArticleModel.findById(req.params.id).select('_id').lean();
    if (!article) {
      res.status(404).json({ error: 'Karmakanda article not found.' });
      return;
    }
    const comment = await KarmakandaCommentModel.findOne({
      _id: req.params.commentId,
      articleId: article._id,
    });
    if (!comment) {
      res.status(404).json({ error: 'Karmakanda comment not found.' });
      return;
    }
    comment.content = validation.value.content;
    await comment.save();
    res.json({
      comment: {
        _id: comment._id,
        authorName: comment.authorName,
        content: comment.content,
        createdAt: comment.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/karmakanda/:id/comments/:commentId', async (req, res, next) => {
  try {
    if (
      !mongoose.isValidObjectId(req.params.id) ||
      !mongoose.isValidObjectId(req.params.commentId)
    ) {
      res.status(400).json({ error: 'Invalid karmakanda comment identifier.' });
      return;
    }
    const comment = await KarmakandaCommentModel.findOneAndDelete({
      _id: req.params.commentId,
      articleId: req.params.id,
    });
    if (!comment) {
      res.status(404).json({ error: 'Karmakanda comment not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    next(error);
  }
});

router.post('/karmakanda', async (req, res, next) => {
  try {
    const validation = validateKarmakandaArticleInput(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const article = await KarmakandaArticleModel.create({
      ...validation.value,
      publishedAt: validation.value.isPublished ? new Date() : null,
    });
    res.status(201).json({ article });
  } catch (error) {
    next(error);
  }
});

router.put('/karmakanda/:id', async (req, res, next) => {
  try {
    const validation = validateKarmakandaArticleInput(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const article = await KarmakandaArticleModel.findById(req.params.id);
    if (!article) {
      res.status(404).json({ error: 'Karmakanda article not found.' });
      return;
    }
    const publishedAt = validation.value.isPublished
      ? article.publishedAt || new Date()
      : null;
    article.set({ ...validation.value, publishedAt });
    await article.save();
    res.json({ article });
  } catch (error) {
    next(error);
  }
});

router.delete('/karmakanda/:id', async (req, res, next) => {
  try {
    const article = await KarmakandaArticleModel.findByIdAndDelete(req.params.id);
    if (!article) {
      res.status(404).json({ error: 'Karmakanda article not found.' });
      return;
    }
    await Promise.all([
      KarmakandaCommentModel.deleteMany({ articleId: article._id }),
      KarmakandaInteractionModel.deleteMany({ articleId: article._id }),
    ]);
    res.json({ deleted: true });
  } catch (error) {
    next(error);
  }
});

// Admin: create a Firebase account and linked Pandit profile
router.post('/pandits', async (req, res, next) => {
  let firebaseAuth;
  let authUser;
  let userCreated = false;
  let panditCreated = false;
  try {
    const fullName = asString(req.body?.fullName, VALIDATION_LIMITS.FULL_NAME_MAX);
    const email = getAccountEmail(req.body?.email);
    const password = getAccountPassword(req.body?.password);
    const phone = asString(req.body?.phone, VALIDATION_LIMITS.PHONE_MAX);
    const address = asString(req.body?.address, VALIDATION_LIMITS.ADDRESS_MAX);
    const experienceYears = Math.max(
      0,
      Math.min(80, Math.round(asNumber(req.body?.experienceYears, 0)))
    );
    const bio = asString(req.body?.bio, VALIDATION_LIMITS.BIO_MAX);
    const approvalStatus = asString(req.body?.approvalStatus, 20);
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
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

    if (
      fullName.length < VALIDATION_LIMITS.FULL_NAME_MIN ||
      fullName.length > VALIDATION_LIMITS.FULL_NAME_MAX
    ) {
      res.status(400).json({ error: 'Full name must be 2-100 characters.' });
      return;
    }
    if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be 8-128 characters.' });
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
    if (!isWithinNepalBounds(lat, lng)) {
      res.status(400).json({ error: 'Pandit location must be within Nepal.' });
      return;
    }
    if (!['pending', 'approved', 'rejected'].includes(approvalStatus)) {
      res.status(400).json({ error: 'Invalid approval status.' });
      return;
    }
    if (services.length === 0 || availableSlots.length === 0) {
      res.status(400).json({ error: 'Select at least one service and available slot.' });
      return;
    }

    firebaseAuth = getFirebaseAdminAuth();
    authUser = await firebaseAuth.createUser({ email, password, displayName: fullName });
    const createdUser = await UserModel.create({
      uid: authUser.uid,
      displayName: fullName,
      email,
      phone,
      photoURL: '',
    });
    userCreated = true;
    const created = await PanditModel.create({
      uid: authUser.uid,
      fullName,
      phone,
      address,
      experienceYears,
      bio,
      approvalStatus,
      isAvailable: asBoolean(req.body?.isAvailable, true),
      gpsEnabled: asBoolean(req.body?.gpsEnabled, true),
      lat,
      lng,
      services,
      availableSlots,
    });
    panditCreated = true;

    res.status(201).json({
      pandit: serializeDoc(created),
      user: serializeDoc(createdUser),
    });
  } catch (err) {
    if (authUser) {
      if (panditCreated || userCreated) {
        await rollbackCreatedRecords(authUser.uid, panditCreated);
      }
      await rollbackFirebaseAccount(firebaseAuth, authUser.uid);
    }
    reportFirebaseAdminError(err, res, next);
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
      actorName: 'Purohitbaaje Admin',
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

    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    if (!isWithinNepalBounds(lat, lng)) {
      res.status(400).json({ error: 'Pandit location must be within Nepal.' });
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
          lat,
          lng,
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

// Admin: create a Firebase-backed user account
router.post('/users', async (req, res, next) => {
  let firebaseAuth;
  let authUser;
  let userCreated = false;
  try {
    const displayName = asString(
      req.body?.displayName,
      VALIDATION_LIMITS.DISPLAY_NAME_MAX
    );
    const email = getAccountEmail(req.body?.email);
    const password = getAccountPassword(req.body?.password);
    const phone = asString(req.body?.phone, VALIDATION_LIMITS.PHONE_MAX);
    if (!displayName) {
      res.status(400).json({ error: 'Display name is required.' });
      return;
    }
    if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be 8-128 characters.' });
      return;
    }
    if (phone && !VALIDATION_LIMITS.PHONE_PATTERN.test(phone)) {
      res.status(400).json({ error: 'User phone must be 7-20 valid digits or empty.' });
      return;
    }

    firebaseAuth = getFirebaseAdminAuth();
    authUser = await firebaseAuth.createUser({ email, password, displayName });
    const created = await UserModel.create({
      uid: authUser.uid,
      displayName,
      email,
      phone,
      photoURL: '',
    });
    userCreated = true;
    res.status(201).json({ user: serializeDoc(created) });
  } catch (err) {
    if (authUser) {
      if (userCreated) await rollbackCreatedRecords(authUser.uid, false);
      await rollbackFirebaseAccount(firebaseAuth, authUser.uid);
    }
    reportFirebaseAdminError(err, res, next);
  }
});

// Edit User record and Firebase account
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
    if (!displayName) {
      res.status(400).json({ error: 'Display name is required.' });
      return;
    }
    const password = getAccountPassword(req.body?.password);
    if (password && (password.length < 8 || password.length > 128)) {
      res.status(400).json({ error: 'Password must be 8-128 characters.' });
      return;
    }

    const existing = await UserModel.findOne({ uid: req.params.uid });
    if (!existing) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const firebaseAuth = getFirebaseAdminAuth();
    const previousProfile = {
      displayName: existing.displayName,
      phone: existing.phone,
    };
    existing.displayName = displayName;
    existing.phone = phone;
    const updated = await existing.save();
    try {
      await firebaseAuth.updateUser(existing.uid, {
        displayName,
        ...(password ? { password } : {}),
      });
    } catch (err) {
      existing.displayName = previousProfile.displayName;
      existing.phone = previousProfile.phone;
      try {
        await existing.save();
      } catch (rollbackErr) {
        console.error('Could not roll back user profile update:', rollbackErr);
      }
      throw err;
    }
    res.json({ user: serializeDoc(updated) });
  } catch (err) {
    reportFirebaseAdminError(err, res, next);
  }
});

// Delete Firebase account and all linked records
router.delete('/users/:uid', async (req, res, next) => {
  try {
    const uid = req.params.uid;
    const existing = await UserModel.findOne({ uid });
    if (!existing) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (
      uid === req.user.uid ||
      existing.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
    ) {
      res.status(403).json({ error: 'The admin account cannot be deleted here.' });
      return;
    }

    const firebaseAuth = getFirebaseAdminAuth();
    try {
      await firebaseAuth.deleteUser(uid);
    } catch (err) {
      if (err?.code !== 'auth/user-not-found') throw err;
    }
    await deleteUserRecords(uid);
    res.json({ deleted: true });
  } catch (err) {
    reportFirebaseAdminError(err, res, next);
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
      actorName: 'Purohitbaaje Admin',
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
            actorName: 'Purohitbaaje Admin',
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
            actorName: 'Purohitbaaje Admin',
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
      actorName: 'Purohitbaaje Admin',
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
