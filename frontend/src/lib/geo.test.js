import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_MAP_CENTER,
  KOSHI_MAP_BOUNDS,
  isWithinNepalBounds,
} from './geo.js';

test('default map center is within Nepal', () => {
  assert.equal(isWithinNepalBounds(DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng), true);
});

test('default map center is within the initial Koshi view', () => {
  assert.equal(
    DEFAULT_MAP_CENTER.lng >= KOSHI_MAP_BOUNDS[0][0] &&
      DEFAULT_MAP_CENTER.lng <= KOSHI_MAP_BOUNDS[1][0] &&
      DEFAULT_MAP_CENTER.lat >= KOSHI_MAP_BOUNDS[0][1] &&
      DEFAULT_MAP_CENTER.lat <= KOSHI_MAP_BOUNDS[1][1],
    true
  );
});

test('Nepal bounds accept Nepal coordinates and reject coordinates outside Nepal', () => {
  assert.equal(isWithinNepalBounds(27.7172, 85.324), true);
  assert.equal(isWithinNepalBounds(28.6139, 77.209), false);
  assert.equal(isWithinNepalBounds(Number.NaN, 85.324), false);
});
