/**
 * Single source of truth for the *fallback* wedding details used when the CMS
 * (Content Manager / Settings) has no value configured yet.
 *
 * Live values always come from the CMS via `getWeddingInfo` / ContentContext;
 * these constants are only the last-resort defaults. Keeping them in one place
 * stops the UI from drifting apart — previously the date fell back to three
 * different values (`2026-11-14`, `2025-06-15`, `June 15th 2025`) depending on
 * which component rendered it.
 */
export const WEDDING_DEFAULTS = {
  // Neutral placeholders: every wedding sets its own in Settings.
  coupleNames: 'Partner & Partner',
  brideName: 'Partner',
  groomName: 'Partner',
  // Canonical wedding date (ISO, date-only) for previews before one is set.
  weddingDate: '2027-06-12',
  // Human-readable form of weddingDate, kept in sync with it.
  dateText: 'June 12th, 2027',
  hashtag: '',
  message: 'Forever & Always',
};

export default WEDDING_DEFAULTS;
