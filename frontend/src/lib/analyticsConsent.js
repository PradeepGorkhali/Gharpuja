const CONSENT_STORAGE_KEY = 'purohitbaaje_analytics_consent';
const VISITOR_ID_STORAGE_KEY = 'purohitbaaje_analytics_visitor';
const VISITOR_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function getAnalyticsConsent() {
  try {
    const value = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return value === 'accepted' || value === 'declined' ? value : 'unknown';
  } catch (error) {
    console.warn('Could not read analytics consent preference:', error);
    return 'unknown';
  }
}

export function saveAnalyticsConsent(value) {
  if (value !== 'accepted' && value !== 'declined') {
    throw new Error('Invalid analytics consent choice.');
  }
  window.localStorage.setItem(CONSENT_STORAGE_KEY, value);
}

export function readAnalyticsVisitorId() {
  try {
    const value = window.localStorage.getItem(VISITOR_ID_STORAGE_KEY);
    return VISITOR_ID_PATTERN.test(value || '') ? value : null;
  } catch (error) {
    console.warn('Could not read analytics visitor ID:', error);
    return null;
  }
}

function createVisitorId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  if (!window.crypto?.getRandomValues) {
    throw new Error('Secure random IDs are not available in this browser.');
  }

  const bytes = window.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function getOrCreateAnalyticsVisitorId() {
  const existingId = readAnalyticsVisitorId();
  if (existingId) return existingId;

  const visitorId = createVisitorId();
  window.localStorage.setItem(VISITOR_ID_STORAGE_KEY, visitorId);
  return visitorId;
}

export function removeAnalyticsVisitorId() {
  window.localStorage.removeItem(VISITOR_ID_STORAGE_KEY);
}
