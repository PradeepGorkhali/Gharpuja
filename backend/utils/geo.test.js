import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isWithinNepalBounds } from './geo.js';

test('Nepal bounds include edge coordinates and reject coordinates outside Nepal', () => {
  assert.equal(isWithinNepalBounds(26.3, 80), true);
  assert.equal(isWithinNepalBounds(30.5, 88.3), true);
  assert.equal(isWithinNepalBounds(27.3, 87.15), true);
  assert.equal(isWithinNepalBounds(28.6139, 77.209), false);
  assert.equal(isWithinNepalBounds(Number.NaN, 87.15), false);
});
