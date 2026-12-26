/**
 * Which wedding this page belongs to. Every wedding's site lives under
 * /w/{slug} (its dashboard under /w/{slug}/admin); the router uses that as its
 * basename, so the rest of the app keeps plain paths like "/rsvp". Outside
 * /w/... is Naoa itself (sign in, choosing a wedding).
 */
const SLUG = /^\/w\/([a-z0-9][a-z0-9-]*)(?=\/|$)/i;

export function weddingSlug(pathname = typeof window !== 'undefined' ? window.location.pathname : '') {
  return pathname.match(SLUG)?.[1] ?? null;
}

/** "/w/{slug}" on a wedding's pages, "" elsewhere. */
export function weddingBase(pathname) {
  const slug = weddingSlug(pathname);
  return slug ? `/w/${slug}` : '';
}

/** A path inside a wedding, e.g. weddingPath('amina-tom', '/admin'). */
export function weddingPath(slug, path = '/') {
  return `/w/${slug}${path === '/' ? '' : path}`;
}

/** Absolute URL of this wedding's site (for links guests receive). */
export function siteUrl() {
  return `${window.location.origin}${weddingBase()}`;
}
