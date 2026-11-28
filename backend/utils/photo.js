export function sanitizePhotoUrl(raw) {
  const candidate = typeof raw === 'string' ? raw.trim() : '';
  if (!candidate) return '';
  if (candidate.length > 1000) return '';
  try {
    const parsed = new URL(candidate);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'googleusercontent.com' ||
        parsed.hostname.endsWith('.googleusercontent.com'))
    ) {
      return candidate;
    }
  } catch {
    return '';
  }
  return '';
}
