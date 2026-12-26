/**
 * Which pages may be dark. Naoa's marketing pages (the ones with the kit's
 * top bar and its light/dark toggle) have a dark mode, and so does a wedding's
 * dashboard, for people who choose it (one choice for both, kept on the
 * device). Everything else (sign-in and sign-up, billing, the wedding sites
 * under /w/) is light by design.
 *
 * The same test runs before the page draws, in the head script of
 * index.html, so a dark page doesn't flash light; colorModeScope.test.js
 * checks the two agree.
 */
export const DARK_PAGES = /^\/(features|for-couples|for-planners|traditions(\/[^/]+)?|vendors(\/[^/]+)?|terms|privacy|community-guidelines)?\/?$/;

/** A wedding's dashboard: light, unless the person chose dark (their device's setting doesn't count). */
export const DASHBOARD_PAGES = /^\/w\/[^/]+\/admin\/dashboard(\/|$)/;

export const COLOR_MODE_KEY = 'okjt-color-mode';

/** The mode a page opens in: the visitor's saved choice, else their device's, on the pages that may be dark. */
export function colorModeFor(pathname, { saved, prefersDark }) {
  if (DASHBOARD_PAGES.test(pathname)) return saved === 'dark' ? 'dark' : null;
  if (!DARK_PAGES.test(pathname)) return null;
  if (saved === 'light' || saved === 'dark') return saved;
  return prefersDark ? 'dark' : null;
}

/** Sets data-theme on <html> for this page (none means the light base). */
export function applyColorModeFor(pathname) {
  let saved = null;
  try { saved = localStorage.getItem(COLOR_MODE_KEY); } catch { /* storage blocked */ }
  const prefersDark = !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const mode = colorModeFor(pathname, { saved, prefersDark });
  const root = document.documentElement;
  if (mode) root.setAttribute('data-theme', mode);
  else root.removeAttribute('data-theme');
  window.dispatchEvent(new Event('okjt-color-mode'));
}
