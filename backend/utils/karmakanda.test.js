import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KarmakandaCommentModel } from '../models/KarmakandaComment.js';
import { KarmakandaInteractionModel } from '../models/KarmakandaInteraction.js';
import {
  validateKarmakandaArticleInput,
  validateKarmakandaCommentInput,
  validateKarmakandaCommentEditInput,
  validateKarmakandaLikeInput,
} from './karmakanda.js';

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

test('karmakanda interactions validate visitor IDs, likes, and comments', () => {
  const visitorId = 'c3b4e43d-4169-4c48-9ab1-481989a1b123';

  assert.deepEqual(validateKarmakandaLikeInput({ visitorId, liked: true }), {
    ok: true,
    value: { visitorId, liked: true },
  });
  assert.deepEqual(
    validateKarmakandaCommentInput({
      visitorId,
      authorName: '  Guest  ',
      content: '  A helpful article.  ',
    }),
    {
      ok: true,
      value: { visitorId, authorName: 'Guest', content: 'A helpful article.' },
    }
  );
  assert.equal(validateKarmakandaLikeInput({ visitorId: 'invalid', liked: true }).ok, false);
  assert.equal(
    validateKarmakandaCommentInput({
      visitorId,
      authorName: 'Guest',
      content: 'x'.repeat(1001),
    }).ok,
    false
  );
  assert.deepEqual(validateKarmakandaCommentEditInput({ content: '  Edited comment. ' }), {
    ok: true,
    value: { content: 'Edited comment.' },
  });
  assert.equal(
    validateKarmakandaCommentEditInput({ content: 'x'.repeat(1001) }).ok,
    false
  );
});

test('karmakanda interaction and comment models validate their article records', async () => {
  const articleId = '507f1f77bcf86cd799439011';
  const visitorId = 'c3b4e43d-4169-4c48-9ab1-481989a1b123';

  await new KarmakandaInteractionModel({ articleId, visitorId, liked: true }).validate();
  await new KarmakandaCommentModel({
    articleId,
    visitorId,
    authorName: 'Guest',
    content: 'Helpful article.',
  }).validate();
});
