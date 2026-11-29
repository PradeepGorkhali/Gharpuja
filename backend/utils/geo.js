import { NEPAL_COORDINATE_BOUNDS } from '../config/constants.js';

export function isWithinNepalBounds(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= NEPAL_COORDINATE_BOUNDS.minLatitude &&
    lat <= NEPAL_COORDINATE_BOUNDS.maxLatitude &&
    lng >= NEPAL_COORDINATE_BOUNDS.minLongitude &&
    lng <= NEPAL_COORDINATE_BOUNDS.maxLongitude
  );
}
