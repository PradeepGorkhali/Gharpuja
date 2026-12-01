import express from 'express';
import { VisitorEventModel } from '../models/VisitorEvent.js';
import { VisitorSessionModel } from '../models/VisitorSession.js';
import { isValidAnalyticsVisitorId, validateAnalyticsEvent } from '../utils/analytics.js';

const router = express.Router();
const DAY_MS = 24 * 60 * 60 * 1000;
const RETENTION_DAYS = 30;
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;
const ACTIVE_VISITOR_MS = 2 * 60 * 1000;
const PAGE_VIEW_DEDUPE_MS = 10 * 1000;
const LOCATION_FIELDS = ['city', 'region', 'country', 'countryCode'];

function readApproximateLocation(req) {
  const value = req.headers['x-purohitbaaje-geo'];
  if (typeof value !== 'string') return {};

  try {
    const geo = JSON.parse(value);
    if (!geo || typeof geo !== 'object' || Array.isArray(geo)) return {};
    return Object.fromEntries(
      LOCATION_FIELDS.map((field) => [
        field,
        typeof geo[field] === 'string' ? geo[field].trim().slice(0, 100) : '',
      ]).filter(([, fieldValue]) => fieldValue)
    );
  } catch {
    return {};
  }
}

router.post('/track', async (req, res, next) => {
  const validation = validateAnalyticsEvent(req.body);
  if (!validation.ok) {
    res.status(400).json({ error: validation.error });
    return;
  }

  try {
    const { visitorId, page, eventType } = validation.value;
    const now = new Date();
    const existing = await VisitorSessionModel.findOne({ visitorId })
      .select('currentPage lastSeenAt lastPageViewAt')
      .lean();
    const previousSeenAt = existing ? new Date(existing.lastSeenAt).getTime() : 0;
    const isNewSession = !existing || now.getTime() - previousSeenAt > SESSION_TIMEOUT_MS;
    const previousPageViewAt = existing?.lastPageViewAt
      ? new Date(existing.lastPageViewAt).getTime()
      : 0;
    const shouldRecordPageView =
      eventType === 'page_view' &&
      (isNewSession ||
        existing.currentPage !== page ||
        now.getTime() - previousPageViewAt > PAGE_VIEW_DEDUPE_MS);
    const location = readApproximateLocation(req);
    const update = {
      $set: {
        currentPage: page,
        lastSeenAt: now,
        expiresAt: new Date(now.getTime() + RETENTION_DAYS * DAY_MS),
        ...location,
        ...(shouldRecordPageView ? { lastPageViewAt: now } : {}),
        ...(isNewSession ? { sessionStartedAt: now } : {}),
      },
      $setOnInsert: {
        visitorId,
        firstSeenAt: now,
      },
    };

    try {
      await VisitorSessionModel.updateOne({ visitorId }, update, { upsert: true });
    } catch (error) {
      if (error?.code !== 11000) throw error;
      await VisitorSessionModel.updateOne({ visitorId }, update);
    }

    if (shouldRecordPageView) {
      await VisitorEventModel.create({
        visitorId,
        page,
        ...location,
        expiresAt: new Date(now.getTime() + RETENTION_DAYS * DAY_MS),
      });
    }

    res.json({ tracked: true });
  } catch (error) {
    next(error);
  }
});

router.delete('/visitor', async (req, res, next) => {
  const { visitorId } = req.body || {};
  if (!isValidAnalyticsVisitorId(visitorId)) {
    res.status(400).json({ error: 'A valid visitor ID is required.' });
    return;
  }

  try {
    await Promise.all([
      VisitorSessionModel.deleteOne({ visitorId }),
      VisitorEventModel.deleteMany({ visitorId }),
    ]);
    res.json({ deleted: true });
  } catch (error) {
    next(error);
  }
});

export default router;
