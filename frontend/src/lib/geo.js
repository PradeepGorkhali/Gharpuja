import { VALIDATION_LIMITS } from '../constants.js';

export const DEFAULT_MAP_CENTER = { lat: 28.6139, lng: 77.209 };

export function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistance(km) {
  if (!Number.isFinite(km) || km < 0) return 'Nearby';
  if (km < 1) {
    return `${Math.max(50, Math.round(km * 1000))} m`;
  }
  if (km < 10) {
    return `${km.toFixed(1)} km`;
  }
  return `${Math.round(km)} km`;
}

export async function compressImageToDataUrl(
  file,
  maxWidth = 760,
  quality = 0.72
) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetWidth = Math.max(1, Math.round(img.width * scale));
        const targetHeight = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable for image compression.'));
          return;
        }
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        let currentQuality = quality;
        let dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
        while (
          dataUrl.length > VALIDATION_LIMITS.IMAGE_DATA_MAX - 1000 &&
          currentQuality > 0.3
        ) {
          currentQuality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
        }
        if (dataUrl.length > VALIDATION_LIMITS.IMAGE_DATA_MAX) {
          reject(
            new Error(
              'Image is still too large after compression. Please select a smaller photo.'
            )
          );
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function validatePhone(phone) {
  return VALIDATION_LIMITS.PHONE_PATTERN.test(String(phone || '').trim());
}

export function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getPositionPromise(options) {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

export async function getBestAvailablePosition() {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    return {
      ok: false,
      reason: 'unsupported',
      message: 'Location services are not supported by this browser.',
    };
  }

  try {
    const pos = await getPositionPromise({
      enableHighAccuracy: true,
      timeout: 6000,
      maximumAge: 15000,
    });
    return {
      ok: true,
      coords: {
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
      },
      accuracy: pos.coords.accuracy,
    };
  } catch (err) {
    if (err?.code === 1) {
      return {
        ok: false,
        reason: 'denied',
        message:
          'Location permission is blocked or denied in your browser. Allow location access or tap "Set on Map" to pick your spot.',
      };
    }

    try {
      const fallbackPos = await getPositionPromise({
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 60000,
      });
      return {
        ok: true,
        coords: {
          lat: Number(fallbackPos.coords.latitude.toFixed(6)),
          lng: Number(fallbackPos.coords.longitude.toFixed(6)),
        },
        accuracy: fallbackPos.coords.accuracy,
      };
    } catch (fallbackErr) {
      if (fallbackErr?.code === 1) {
        return {
          ok: false,
          reason: 'denied',
          message:
            'Location permission is blocked or denied in your browser. Allow location access or tap "Set on Map" to pick your spot.',
        };
      }
      if (fallbackErr?.code === 3) {
        return {
          ok: false,
          reason: 'timeout',
          message:
            'Location request timed out. Try again or tap "Set on Map" to pick your spot.',
        };
      }
      return {
        ok: false,
        reason: 'unavailable',
        message:
          'Unable to detect device GPS. Search your area or tap "Set on Map" to place your pin.',
      };
    }
  }
}
