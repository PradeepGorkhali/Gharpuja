import { VALIDATION_LIMITS } from '../constants.js';

export const DEFAULT_MAP_CENTER = { lat: 27.3, lng: 87.15 };
export const NEPAL_MAP_BOUNDS = [
  [80, 26.3],
  [88.3, 30.5],
];
export const KOSHI_MAP_BOUNDS = [
  [86, 26.3],
  [88.3, 28.3],
];

export function isWithinNepalBounds(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= NEPAL_MAP_BOUNDS[0][1] &&
    lat <= NEPAL_MAP_BOUNDS[1][1] &&
    lng >= NEPAL_MAP_BOUNDS[0][0] &&
    lng <= NEPAL_MAP_BOUNDS[1][0]
  );
}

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
    if (!file?.type?.startsWith('image/')) {
      reject(new Error('Please select a supported image file.'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    const releaseImage = () => URL.revokeObjectURL(objectUrl);
    img.onerror = () => {
      releaseImage();
      reject(new Error('Could not open this image. Please choose a JPEG, PNG, or WebP file.'));
    };
    img.onload = () => {
      releaseImage();
      try {
        const scale = Math.min(
          1,
          maxWidth / Math.max(img.width, img.height)
        );
        let targetWidth = Math.max(1, Math.round(img.width * scale));
        let targetHeight = Math.max(1, Math.round(img.height * scale));
        let currentQuality = quality;
        let dataUrl = '';

        while (true) {
          const canvas = document.createElement('canvas');
          canvas.width = targetWidth;
          canvas.height = targetHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Canvas context unavailable for image compression.');
          }
          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
          dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
          if (dataUrl.length <= VALIDATION_LIMITS.IMAGE_DATA_MAX) break;

          if (currentQuality > 0.35) {
            currentQuality = Math.max(0.35, currentQuality - 0.1);
          } else {
            targetWidth = Math.round(targetWidth * 0.85);
            targetHeight = Math.round(targetHeight * 0.85);
            if (Math.max(targetWidth, targetHeight) < 160) {
              throw new Error('Image is too large to process. Please choose a smaller photo.');
            }
          }
        }
        resolve(dataUrl);
      } catch (error) {
        reject(
          error instanceof Error
            ? error
            : new Error('Could not process the selected image.')
        );
      }
    };
    img.src = objectUrl;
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
