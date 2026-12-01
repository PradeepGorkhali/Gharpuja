const BLOG_POST_LIMITS = {
  title: 140,
  excerpt: 300,
  content: 20000,
};

const BLOG_AUDIENCES = new Set(['pandits', 'users']);

export function validateBlogPostInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Blog post details are required.' };
  }

  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const excerpt = typeof body.excerpt === 'string' ? body.excerpt.trim() : '';
  const content = typeof body.content === 'string' ? body.content.trim() : '';

  if (title.length < 3 || title.length > BLOG_POST_LIMITS.title) {
    return { ok: false, error: 'Title must be 3-140 characters.' };
  }
  if (excerpt.length < 10 || excerpt.length > BLOG_POST_LIMITS.excerpt) {
    return { ok: false, error: 'Short introduction must be 10-300 characters.' };
  }
  if (content.length < 20 || content.length > BLOG_POST_LIMITS.content) {
    return { ok: false, error: 'Article content must be 20-20000 characters.' };
  }
  if (!BLOG_AUDIENCES.has(body.audience)) {
    return { ok: false, error: 'Choose a valid blog category.' };
  }
  if (typeof body.isPublished !== 'boolean') {
    return { ok: false, error: 'Publication status must be selected.' };
  }

  return {
    ok: true,
    value: { title, excerpt, content, audience: body.audience, isPublished: body.isPublished },
  };
}
