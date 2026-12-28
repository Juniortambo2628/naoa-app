/**
 * Single source of truth for the *fallback* wedding details used when the CMS
 * (Content Manager / Settings) has no value configured yet.
 *
 * Live values always come from the CMS via `getWeddingInfo` / ContentContext;
 * these constants are only the last-resort defaults. There is none for the
 * date: until it's chosen, pages say it's to be confirmed.
 */
export const WEDDING_DEFAULTS = {
  // Neutral placeholders: every wedding sets its own in Settings.
  coupleNames: 'Partner & Partner',
  brideName: 'Partner',
  groomName: 'Partner',
  hashtag: '',
  message: 'Forever & Always',
};

export default WEDDING_DEFAULTS;
