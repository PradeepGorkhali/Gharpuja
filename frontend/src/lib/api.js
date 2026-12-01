import { getAuthToken } from './firebase.js';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const DATABASE_ERROR_CODES = new Set([
  'missing_uri',
  'atlas_ip_whitelist',
  'auth_failed',
  'network_unreachable',
  'connection_failed',
]);
const SERVICE_UNAVAILABLE_MESSAGE = 'Some features are temporarily unavailable. Please try again later.';

export const DATA_REFRESH_EVENT = 'gharmapuja-data-refresh';

export function triggerDataRefresh(scope = 'all') {
  window.dispatchEvent(new CustomEvent(DATA_REFRESH_EVENT, { detail: { scope } }));
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, authRequired = false, includeAuth = true } = options;
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const token = includeAuth ? await getAuthToken() : null;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  } else if (authRequired) {
    throw new Error('Authentication required. Please sign in with Gmail.');
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
  }

  if (!response.ok) {
    const errMsg = DATABASE_ERROR_CODES.has(data?.errorCode)
      ? SERVICE_UNAVAILABLE_MESSAGE
      : data?.error || `Request failed with status ${response.status}`;
    const err = new Error(errMsg);
    err.status = response.status;
    throw err;
  }

  return data;
}
