import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateKarmakandaArticleInput } from './karmakanda.js';

const VALID_ARTICLE = {
  title: 'Daily puja steps',
  excerpt: 'A practical guide to daily worship.',
  content: 'Prepare the altar and follow the daily worship steps.',
  ritualSection: 'knowledge',
  ritualCategory: 'puja-vidhi',
  coverImage: 'https://example.com/cover.jpg',
  isPublished: true,
};

test('karmakanda validation trims content and accepts a matching category', () => {
  const result = validateKarmakandaArticleInput({
    ...VALID_ARTICLE,
    title: '  Daily puja steps  ',
    coverImage: ' https://example.com/cover.jpg ',
  });

  assert.equal(result.ok, true);
  assert.equal(result.value.title, 'Daily puja steps');
  assert.equal(result.value.coverImage, 'https://example.com/cover.jpg');
});

test('karmakanda validation rejects mismatched categories and non-HTTP cover URLs', () => {
  assert.equal(
    validateKarmakandaArticleInput({ ...VALID_ARTICLE, ritualCategory: 'vrat-parva' }).ok,
    false
  );
  assert.equal(
    validateKarmakandaArticleInput({ ...VALID_ARTICLE, coverImage: 'javascript:alert(1)' }).ok,
    false
  );
});
