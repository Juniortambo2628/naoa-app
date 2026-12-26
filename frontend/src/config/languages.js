/**
 * Every language a wedding site can be offered in: Kenya's two official
 * languages, the languages of its communities, those of Kenyan Asian
 * families, and a few international ones for guests from abroad.
 *
 * - `code` is the i18n code (ISO 639-1 where one exists, else ISO 639-3).
 * - `mt` is the Google Translate code, set only where Google can translate
 *   into it (checked against Google's published list, Oct 2026). Without it
 *   the couple writes that language by hand in the CMS.
 * - Kenyan languages without their own interface strings fall back to
 *   Kiswahili, then English, for buttons and labels (see `uiFallback`).
 *
 * Right-to-left scripts (Arabic, Urdu) are left out until the guest site
 * supports right-to-left layout. Keep the backend's
 * config/naoa.php `translation_targets` in step with the `mt` codes.
 */
export const LANGUAGE_GROUPS = [
  { id: 'official', label: 'Official languages' },
  { id: 'bantu', label: 'Bantu languages of Kenya' },
  { id: 'nilotic', label: 'Nilotic languages of Kenya' },
  { id: 'cushitic', label: 'Cushitic languages of Kenya' },
  { id: 'asian', label: 'Kenyan Asian communities' },
  { id: 'international', label: 'International guests' },
];

export const LANGUAGES = [
  // Official
  { code: 'en', name: 'English', native: 'English', group: 'official', mt: 'en' },
  { code: 'sw', name: 'Kiswahili', native: 'Kiswahili', group: 'official', mt: 'sw' },

  // Bantu
  { code: 'ki', name: 'Kikuyu', native: 'Gĩkũyũ', group: 'bantu' },
  { code: 'luy', name: 'Luhya', native: 'Oluluhya', group: 'bantu' },
  { code: 'bxk', name: 'Bukusu (Luhya)', native: 'Lubukusu', group: 'bantu' },
  { code: 'rag', name: 'Maragoli (Luhya)', native: 'Lulogooli', group: 'bantu' },
  { code: 'kam', name: 'Kamba', native: 'Kikamba', group: 'bantu' },
  { code: 'guz', name: 'Kisii', native: 'Ekegusii', group: 'bantu' },
  { code: 'mer', name: 'Meru', native: 'Kĩmĩĩrũ', group: 'bantu' },
  { code: 'ebu', name: 'Embu', native: 'Kĩembu', group: 'bantu' },
  { code: 'thk', name: 'Tharaka', native: 'Kĩtharaka', group: 'bantu' },
  { code: 'nyf', name: 'Giriama (Mijikenda)', native: 'Kigiryama', group: 'bantu' },
  { code: 'dig', name: 'Digo (Mijikenda)', native: 'Chidigo', group: 'bantu' },
  { code: 'dug', name: 'Duruma (Mijikenda)', native: 'Kiduruma', group: 'bantu' },
  { code: 'dav', name: 'Taita', native: 'Kidawida', group: 'bantu' },
  { code: 'tvs', name: 'Taveta', native: 'Kitaveta', group: 'bantu' },
  { code: 'pkb', name: 'Pokomo', native: 'Kipfokomo', group: 'bantu' },
  { code: 'kuj', name: 'Kuria', native: 'Igikuria', group: 'bantu' },
  { code: 'sxb', name: 'Suba', native: 'Olusuba', group: 'bantu' },

  // Nilotic
  { code: 'luo', name: 'Luo', native: 'Dholuo', group: 'nilotic', mt: 'luo' },
  { code: 'kln', name: 'Kalenjin', native: 'Kalenjin', group: 'nilotic' },
  { code: 'sgc', name: 'Kipsigis (Kalenjin)', native: 'Kipsigis', group: 'nilotic' },
  { code: 'niq', name: 'Nandi (Kalenjin)', native: 'Nandi', group: 'nilotic' },
  { code: 'mas', name: 'Maasai', native: 'Maa', group: 'nilotic' },
  { code: 'saq', name: 'Samburu', native: 'Sampur', group: 'nilotic' },
  { code: 'tuv', name: 'Turkana', native: 'Ng’aturkana', group: 'nilotic' },
  { code: 'teo', name: 'Teso', native: 'Ateso', group: 'nilotic' },
  { code: 'pko', name: 'Pokot', native: 'Pökoot', group: 'nilotic' },

  // Cushitic
  { code: 'so', name: 'Somali', native: 'Af-Soomaali', group: 'cushitic', mt: 'so' },
  { code: 'om', name: 'Borana / Oromo', native: 'Afaan Oromoo', group: 'cushitic', mt: 'om' },
  { code: 'rel', name: 'Rendille', native: 'Rendille', group: 'cushitic' },

  // Kenyan Asian communities
  { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી', group: 'asian', mt: 'gu' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी', group: 'asian', mt: 'hi' },
  { code: 'pa', name: 'Punjabi', native: 'ਪੰਜਾਬੀ', group: 'asian', mt: 'pa' },

  // International
  { code: 'fr', name: 'French', native: 'Français', group: 'international', mt: 'fr' },
  { code: 'de', name: 'German', native: 'Deutsch', group: 'international', mt: 'de' },
  { code: 'zh', name: 'Chinese', native: '中文', group: 'international', mt: 'zh-CN' },
  { code: 'ms', name: 'Malay', native: 'Melayu', group: 'international', mt: 'ms' },
];

const BY_CODE = Object.fromEntries(LANGUAGES.map((l) => [l.code, l]));

/** A new wedding's site languages, and what a wedding without the setting offers. */
export const DEFAULT_SITE_LANGUAGES = ['en', 'sw'];

/** Kenyan languages a guest site can be in, for the marketing pages' counts. */
export const KENYAN_LANGUAGES = LANGUAGES.filter((l) => !['asian', 'international'].includes(l.group));
export const AUTO_TRANSLATED = LANGUAGES.filter((l) => l.mt && l.code !== 'en');

export const languageByCode = (code) => BY_CODE[code] || null;

/** "Gĩkũyũ" — what a guest sees in the language menu. */
export const languageLabel = (code) => BY_CODE[code]?.native || code;

/** Whether the CMS can fill this language in automatically. */
export const canAutoTranslate = (code) => Boolean(BY_CODE[code]?.mt) && code !== 'en';

/**
 * A wedding's chosen site languages (the `site_languages` setting): known
 * codes only, English first (it's what everything is written in first).
 */
export function siteLanguages(setting) {
  const list = Array.isArray(setting) && setting.length ? setting : DEFAULT_SITE_LANGUAGES;
  const known = list.filter((code) => BY_CODE[code]);
  return ['en', ...known.filter((code) => code !== 'en')];
}

/**
 * i18next fallbacks: Kenyan languages without interface strings show
 * Kiswahili buttons and labels, everything else English.
 */
export function uiFallback(code) {
  const lang = BY_CODE[code];
  if (!lang || ['en', 'sw'].includes(code)) return ['en'];
  return ['bantu', 'nilotic', 'cushitic'].includes(lang.group) ? ['sw', 'en'] : ['en'];
}

/**
 * The text to show from a `{ en, sw, ki, … }` content value: the language
 * itself, then its fallbacks (Kenyan languages try Kiswahili), then any
 * language that has text. Plain strings pass through.
 */
export function localized(value, code) {
  if (!value || typeof value !== 'object') return value || '';
  for (const lang of [code, ...uiFallback(code)]) if (value[lang]) return value[lang];
  return Object.values(value).find(Boolean) || '';
}
