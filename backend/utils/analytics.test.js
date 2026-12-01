import assert from 'node:assert/strict';
import { test } from 'node:test';
import { VisitorEventModel } from '../models/VisitorEvent.js';
import { VisitorSessionModel } from '../models/VisitorSession.js';
import { validateAnalyticsEvent } from './analytics.js';

test('analytics validation accepts an anonymous page view', () => {
  const visitorId = 'c3b4e43d-4169-4c48-9ab1-481989a1b123';

  assert.deepEqual(validateAnalyticsEvent({ visitorId, page: 'map', eventType: 'page_view' }), {
    ok: true,
    value: { visitorId, page: 'map', eventType: 'page_view' },
  });
});

test('analytics validation rejects identifiers, pages, and event types outside the allowlist', () => {
  const visitorId = 'c3b4e43d-4169-4c48-9ab1-481989a1b123';

  assert.equal(
    validateAnalyticsEvent({ visitorId: 'visitor', page: 'map', eventType: 'page_view' }).ok,
    false
  );
  assert.equal(
    validateAnalyticsEvent({
      visitorId,
      page: '/private?email=a@b.com',
      eventType: 'page_view',
    }).ok,
    false
  );
  assert.equal(
    validateAnalyticsEvent({ visitorId, page: 'map', eventType: 'identify' }).ok,
    false
  );
});

test('analytics records retain only approximate location fields and use 30-day TTL indexes', async () => {
  const now = new Date();
  const visitorId = 'c3b4e43d-4169-4c48-9ab1-481989a1b123';

  await new VisitorSessionModel({
    visitorId,
    currentPage: 'map',
    firstSeenAt: now,
    sessionStartedAt: now,
    lastSeenAt: now,
    expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
    city: 'Kathmandu',
    region: 'Bagmati',
    country: 'Nepal',
  }).validate();
  await new VisitorEventModel({
    visitorId,
    page: 'map',
    createdAt: now,
    expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
  }).validate();

  for (const model of [VisitorSessionModel, VisitorEventModel]) {
    assert.equal(
      model.schema.indexes().some(
        ([fields, options]) => fields.expiresAt === 1 && options.expireAfterSeconds === 0
      ),
      true
    );
    for (const privateField of ['ip', 'latitude', 'longitude', 'lat', 'lng']) {
      assert.equal(model.schema.path(privateField), undefined);
    }
  }
});
