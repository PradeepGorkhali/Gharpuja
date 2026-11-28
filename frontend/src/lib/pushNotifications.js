import { deleteToken, getMessaging, getToken, isSupported } from 'firebase/messaging';
import { apiRequest } from './api.js';
import { auth } from './firebase.js';

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY || '';
const PUSH_ENABLED_STORAGE_KEY = 'gharmapuja_push_notifications_enabled';
const PUSH_TOKEN_STORAGE_KEY = 'gharmapuja_push_token';

export const pushNotificationsConfigured = Boolean(VAPID_KEY);

export function getPushEnabledPreference() {
  try {
    return window.localStorage.getItem(PUSH_ENABLED_STORAGE_KEY) === 'true';
  } catch (error) {
    console.warn('Could not read push notification preference:', error);
    return false;
  }
}

export async function isPushNotificationsSupported() {
  if (
    !pushNotificationsConfigured ||
    typeof window === 'undefined' ||
    !window.isSecureContext ||
    !('serviceWorker' in navigator) ||
    !('Notification' in window)
  ) {
    return false;
  }
  return isSupported();
}

function savePushPreference(enabled) {
  try {
    if (enabled) {
      window.localStorage.setItem(PUSH_ENABLED_STORAGE_KEY, 'true');
    } else {
      window.localStorage.removeItem(PUSH_ENABLED_STORAGE_KEY);
    }
  } catch (error) {
    console.warn('Could not save push notification preference:', error);
  }
}

function savePushToken(token) {
  try {
    window.localStorage.setItem(PUSH_TOKEN_STORAGE_KEY, token);
  } catch (error) {
    console.warn('Could not save push notification token locally:', error);
  }
}

function getSavedPushToken() {
  try {
    return window.localStorage.getItem(PUSH_TOKEN_STORAGE_KEY) || '';
  } catch (error) {
    console.warn('Could not read saved push notification token:', error);
    return '';
  }
}

export async function registerPushNotifications({ requestPermission = false } = {}) {
  if (!pushNotificationsConfigured) {
    const error = new Error('Push notifications require a Firebase Web Push VAPID key.');
    error.code = 'push/vapid-key-missing';
    throw error;
  }
  if (
    typeof window === 'undefined' ||
    !window.isSecureContext ||
    !('serviceWorker' in navigator) ||
    !('Notification' in window)
  ) {
    const error = new Error('Push notifications are not supported in this browser.');
    error.code = 'push/unsupported';
    throw error;
  }

  const permissionRequest =
    requestPermission && window.Notification.permission === 'default'
      ? window.Notification.requestPermission()
      : Promise.resolve(window.Notification.permission);
  const permission = await permissionRequest;
  if (permission !== 'granted') {
    const error = new Error('Notification permission was not granted.');
    error.code = 'push/permission-denied';
    throw error;
  }
  if (!(await isPushNotificationsSupported())) {
    const error = new Error('Push notifications are not supported in this browser.');
    error.code = 'push/unsupported';
    throw error;
  }

  const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  const messaging = getMessaging(auth.app);
  const token = await getToken(messaging, {
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: registration,
  });
  if (!token) {
    const error = new Error('Firebase did not return a push token.');
    error.code = 'push/token-unavailable';
    throw error;
  }

  await apiRequest('/api/notifications/push-token', {
    method: 'PUT',
    body: { token },
    authRequired: true,
  });
  savePushToken(token);
  savePushPreference(true);
}

export async function unregisterPushNotifications() {
  const token = getSavedPushToken();
  let serverError = null;
  if (token) {
    try {
      await apiRequest('/api/notifications/push-token', {
        method: 'DELETE',
        body: { token },
        authRequired: true,
      });
    } catch (error) {
      serverError = error;
    }
  }

  try {
    if (await isSupported()) {
      await deleteToken(getMessaging(auth.app));
    }
  } catch (error) {
    if (!serverError) serverError = error;
  }

  try {
    window.localStorage.removeItem(PUSH_TOKEN_STORAGE_KEY);
  } catch (error) {
    console.warn('Could not clear saved push notification token:', error);
  }
  savePushPreference(false);

  if (serverError) throw serverError;
}
