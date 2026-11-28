import express from 'express';
import { PushTokenModel } from '../models/PushToken.js';
import { isAdminUser, requireAuth } from '../middleware/auth.js';
import { NotificationModel } from '../models/Notification.js';
import { serializeDoc } from '../utils/serialize.js';

const router = express.Router();

function allowedRecipients(user) {
  return isAdminUser(user) ? [user.uid, 'admin'] : [user.uid];
}

// Get notifications for signed-in user (plus 'admin' channel if Admin)
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const list = await NotificationModel.find({
      recipientUid: { $in: allowedRecipients(req.user) },
    })
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ notifications: list.map(serializeDoc) });
  } catch (err) {
    next(err);
  }
});

router.put('/push-token', requireAuth, async (req, res, next) => {
  const token =
    typeof req.body?.token === 'string' ? req.body.token.trim() : '';
  if (!token || token.length > 4096) {
    res.status(400).json({ error: 'A valid push token is required.' });
    return;
  }

  try {
    await PushTokenModel.updateOne(
      { token },
      { $set: { uid: req.user.uid }, $setOnInsert: { token } },
      { upsert: true }
    );
    res.json({ registered: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/push-token', requireAuth, async (req, res, next) => {
  const token =
    typeof req.body?.token === 'string' ? req.body.token.trim() : '';
  if (!token || token.length > 4096) {
    res.status(400).json({ error: 'A valid push token is required.' });
    return;
  }

  try {
    await PushTokenModel.deleteOne({ uid: req.user.uid, token });
    res.json({ unregistered: true });
  } catch (err) {
    next(err);
  }
});

// Mark all unread notifications read
router.patch('/read-all', requireAuth, async (req, res, next) => {
  try {
    await NotificationModel.updateMany(
      { recipientUid: { $in: allowedRecipients(req.user) }, isRead: false },
      { $set: { isRead: true } }
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Mark single notification read
router.patch('/:id/read', requireAuth, async (req, res, next) => {
  try {
    const notif = await NotificationModel.findOneAndUpdate(
      {
        _id: req.params.id,
        recipientUid: { $in: allowedRecipients(req.user) },
      },
      { $set: { isRead: true } },
      { new: true }
    );
    if (!notif) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    res.json({ notification: serializeDoc(notif) });
  } catch (err) {
    next(err);
  }
});

// Delete notification
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const result = await NotificationModel.deleteOne({
      _id: req.params.id,
      recipientUid: { $in: allowedRecipients(req.user) },
    });
    if (result.deletedCount === 0) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
