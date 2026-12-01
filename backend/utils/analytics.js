const ANALYTICS_PAGES = new Set([
  'map',
  'directory',
  'horoscope',
  'blog',
  'bookings',
  'pandit-portal',
]);
const VISITOR_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidAnalyticsVisitorId(value) {
  return typeof value === 'string' && VISITOR_ID_PATTERN.test(value);
}

export function validateAnalyticsEvent(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    !isValidAnalyticsVisitorId(body.visitorId) ||
    !ANALYTICS_PAGES.has(body.page) ||
    !['page_view', 'heartbeat'].includes(body.eventType)
  ) {
    return {
      ok: false,
      error: 'A valid visitor ID, page, and analytics event type are required.',
    };
  }

  return {
    ok: true,
    value: {
      visitorId: body.visitorId,
      page: body.page,
      eventType: body.eventType,
    },
  };
}
