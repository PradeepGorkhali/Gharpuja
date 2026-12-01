const BLOG_POST_LIMITS = {
  title: 140,
  excerpt: 300,
  content: 20000,
};

const BLOG_AUDIENCES = new Set(['pandits', 'users']);
const BLOG_VISITOR_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidBlogVisitorId(value) {
  return typeof value === 'string' && BLOG_VISITOR_ID_PATTERN.test(value);
}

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

export function validateBlogLikeInput(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    !isValidBlogVisitorId(body.visitorId) ||
    typeof body.liked !== 'boolean'
  ) {
    return { ok: false, error: 'A valid visitor ID and like state are required.' };
  }

  return { ok: true, value: { visitorId: body.visitorId, liked: body.liked } };
}

export function validateBlogRatingInput(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    !isValidBlogVisitorId(body.visitorId) ||
    !Number.isInteger(body.rating) ||
    body.rating < 1 ||
    body.rating > 5
  ) {
    return { ok: false, error: 'A valid visitor ID and a 1-5 star rating are required.' };
  }

  return { ok: true, value: { visitorId: body.visitorId, rating: body.rating } };
}

export function validateBlogCommentInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Comment details are required.' };
  }

  const authorName = typeof body.authorName === 'string' ? body.authorName.trim() : '';
  const content = typeof body.content === 'string' ? body.content.trim() : '';

  if (!isValidBlogVisitorId(body.visitorId)) {
    return { ok: false, error: 'A valid visitor ID is required.' };
  }
  if (authorName.length < 1 || authorName.length > 50) {
    return { ok: false, error: 'Name must be 1-50 characters.' };
  }
  if (content.length < 1 || content.length > 1000) {
    return { ok: false, error: 'Comment must be 1-1000 characters.' };
  }

  return { ok: true, value: { visitorId: body.visitorId, authorName, content } };
}
