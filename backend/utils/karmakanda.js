export const RITUAL_CATEGORIES = {
  knowledge: new Set(['puja-vidhi', 'stotra-mantra', 'vrat-katha', 'sanskar']),
  materials: new Set([
    'nitya-puja',
    'jeevan-sanskar',
    'ghar-shubharambh',
    'shanti-aradhana',
    'pitri-karya-daan',
    'vrat-parva',
  ]),
};

export function validateKarmakandaArticleInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Article details are required.' };
  }

  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const excerpt = typeof body.excerpt === 'string' ? body.excerpt.trim() : '';
  const content = typeof body.content === 'string' ? body.content.trim() : '';
  const ritualSection = typeof body.ritualSection === 'string' ? body.ritualSection : '';
  const ritualCategory = typeof body.ritualCategory === 'string' ? body.ritualCategory : '';
  const coverImage = typeof body.coverImage === 'string' ? body.coverImage.trim() : '';

  if (title.length < 3 || title.length > 140) {
    return { ok: false, error: 'Title must be 3-140 characters.' };
  }
  if (excerpt.length < 10 || excerpt.length > 300) {
    return { ok: false, error: 'Short introduction must be 10-300 characters.' };
  }
  if (content.length < 20 || content.length > 20000) {
    return { ok: false, error: 'Article content must be 20-20000 characters.' };
  }
  if (!RITUAL_CATEGORIES[ritualSection]?.has(ritualCategory)) {
    return { ok: false, error: 'Choose a valid ritual section and category.' };
  }
  if (coverImage.length > 2000) {
    return { ok: false, error: 'Cover image URL must be 2000 characters or fewer.' };
  }
  if (!coverImage) {
    return { ok: false, error: 'A cover image URL is required.' };
  }
  let imageUrl;
  try {
    imageUrl = new URL(coverImage);
  } catch {
    return { ok: false, error: 'Enter a valid HTTP or HTTPS cover image URL.' };
  }
  if (!['http:', 'https:'].includes(imageUrl.protocol)) {
    return { ok: false, error: 'Enter a valid HTTP or HTTPS cover image URL.' };
  }
  if (typeof body.isPublished !== 'boolean') {
    return { ok: false, error: 'Publication status must be selected.' };
  }

  return {
    ok: true,
    value: {
      title,
      excerpt,
      content,
      ritualSection,
      ritualCategory,
      coverImage,
      isPublished: body.isPublished,
    },
  };
}
