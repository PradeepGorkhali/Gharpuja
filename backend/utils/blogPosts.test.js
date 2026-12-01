import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  validateBlogCommentInput,
  validateBlogLikeInput,
  validateBlogPostInput,
  validateBlogRatingInput,
} from './blogPosts.js';
import { NotificationModel } from '../models/Notification.js';

test('blog post validation trims fields and accepts supported audience categories', () => {
  const result = validateBlogPostInput({
    title: '  Puja guide  ',
    excerpt: '  A short guide for devotees.  ',
    content: '  Learn how to prepare for a puja ceremony.  ',
    audience: 'users',
    isPublished: true,
  });

  assert.deepEqual(result, {
    ok: true,
    value: {
      title: 'Puja guide',
      excerpt: 'A short guide for devotees.',
      content: 'Learn how to prepare for a puja ceremony.',
      audience: 'users',
      isPublished: true,
    },
  });
});

test('blog post validation rejects invalid audience and oversized content', () => {
  const basePost = {
    title: 'Valid title',
    excerpt: 'A valid short introduction.',
    content: 'A valid article with enough content.',
    audience: 'everyone',
    isPublished: false,
  };

  assert.equal(validateBlogPostInput(basePost).ok, false);
  assert.equal(
    validateBlogPostInput({ ...basePost, audience: 'pandits', content: 'x'.repeat(20001) }).ok,
    false
  );
});

test('blog interaction validation accepts a UUID visitor and valid reaction values', () => {
  const visitorId = 'c3b4e43d-4169-4c48-9ab1-481989a1b123';

  assert.deepEqual(validateBlogLikeInput({ visitorId, liked: true }), {
    ok: true,
    value: { visitorId, liked: true },
  });
  assert.deepEqual(validateBlogRatingInput({ visitorId, rating: 5 }), {
    ok: true,
    value: { visitorId, rating: 5 },
  });
});

test('blog interaction validation rejects invalid visitor IDs and ratings', () => {
  assert.equal(validateBlogLikeInput({ visitorId: 'visitor', liked: true }).ok, false);
  assert.equal(
    validateBlogRatingInput({
      visitorId: 'c3b4e43d-4169-4c48-9ab1-481989a1b123',
      rating: 6,
    }).ok,
    false
  );
});

test('blog comments are trimmed and limited to 1000 characters', () => {
  const visitorId = 'c3b4e43d-4169-4c48-9ab1-481989a1b123';

  assert.deepEqual(
    validateBlogCommentInput({
      visitorId,
      authorName: '  Guest  ',
      content: '  Helpful article.  ',
    }),
    {
      ok: true,
      value: { visitorId, authorName: 'Guest', content: 'Helpful article.' },
    }
  );
  assert.equal(
    validateBlogCommentInput({
      visitorId,
      authorName: 'Guest',
      content: 'x'.repeat(1001),
    }).ok,
    false
  );
});

test('notification model accepts blog activity notification types', async () => {
  for (const type of ['blog_like', 'blog_comment', 'blog_rating']) {
    const notification = new NotificationModel({
      recipientUid: 'admin',
      actorUid: 'visitor-id',
      actorName: 'Website visitor',
      type,
      title: 'Blog activity',
      message: 'A visitor interacted with a blog post.',
    });

    await notification.validate();
  }
});
