import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateBlogPostInput } from './blogPosts.js';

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
