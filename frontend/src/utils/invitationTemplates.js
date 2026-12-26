import { LANGUAGES } from '../config/languages';

/**
 * Starter invitation cards for the ceremonies the planning wizard creates:
 * the event's name, the couple, an invitation line and what the step means,
 * with its date, the guest's RSVP code and (when known) the place.
 *
 * Words come in English and Kiswahili as written here; the wedding's other
 * site languages are machine-translated where Google supports them, and the
 * Kenyan languages it doesn't fall back to Kiswahili for the couple to edit.
 */

/** Colours by region, as a starting point the couple can change. */
const PALETTES = {
  Central: { accent: '#7A5C3E', background: '#FBF7F1' },
  Eastern: { accent: '#8C5A2B', background: '#FCF6EE' },
  Western: { accent: '#4F6B3A', background: '#F7F9F2' },
  Nyanza: { accent: '#2F5D6B', background: '#F3F8F9' },
  'Rift Valley': { accent: '#9B3D2B', background: '#FCF4F0' },
  Coast: { accent: '#1F6F78', background: '#F2F9F8' },
  'North & North-Eastern': { accent: '#A0662D', background: '#FDF7EF' },
  Nationwide: { accent: '#A67B5B', background: '#FFFFFF' },
};

export const paletteFor = (region) => PALETTES[region] || PALETTES.Nationwide;

/** The canvas renders card text as HTML; names and translations are plain text. */
const escapeHtml = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The hand-written lines: English and Kiswahili. */
export const WRITTEN_LINES = {
  en: (event) => `Together with our families, we warmly invite you to join us for ${event}.`,
  sw: (event) => `Pamoja na familia zetu, tunakualika kwa furaha ujumuike nasi katika ${event}.`,
};

/**
 * How each of the wedding's site languages gets its words: 'written' (above),
 * 'translated' (Google), or 'fallback' (Kiswahili, then English).
 */
export function wordingSource(code) {
  if (WRITTEN_LINES[code]) return 'written';
  return LANGUAGES.find((l) => l.code === code)?.mt ? 'translated' : 'fallback';
}

/**
 * The card's words in every language: { [code]: { eyebrow, title, message, meaning } }.
 * `translate(text, mtCode)` resolves to the translation (or rejects).
 */
export async function templateContent({ eventName, meaning, coupleNames, languages, translate }) {
  const words = (message, meaningText) => ({
    eyebrow: escapeHtml(eventName.toUpperCase()),
    title: escapeHtml(coupleNames),
    message: escapeHtml(message),
    meaning: escapeHtml(meaningText),
  });
  const swMeaning = translate ? await translate(meaning, 'sw').catch(() => meaning) : meaning;
  const content = {
    en: words(WRITTEN_LINES.en(eventName), meaning),
    sw: words(WRITTEN_LINES.sw(eventName), swMeaning),
  };

  await Promise.all(languages.filter((code) => !content[code]).map(async (code) => {
    const mt = LANGUAGES.find((l) => l.code === code)?.mt;
    if (mt && translate) {
      try {
        const [message, meaningText] = await Promise.all([translate(WRITTEN_LINES.en(eventName), mt), translate(meaning, mt)]);
        content[code] = words(message, meaningText);
        return;
      } catch {
        // Fall through to Kiswahili.
      }
    }
    content[code] = { ...content.sw };
  }));

  return content;
}

let seq = 0;
const id = (prefix) => `${prefix}_${Date.now()}_${seq++}`;

/** A one-page invitation document (the shape the designer saves). */
export function buildEventInvitation({ content, region, withVenue = false }) {
  const { accent, background } = paletteFor(region);
  const items = [
    { id: id('frame'), type: 'frame', x: 20, y: 20, width: 460, height: 585, color: accent, thickness: 2, zIndex: 10 },
    { id: id('eyebrow'), type: 'text', textKey: 'eyebrow', x: 40, y: 70, width: 420, height: 36, fontStyle: 'sans', fontSize: 15, letterSpacing: 4, zIndex: 40, textAlign: 'center', color: accent },
    { id: id('title'), type: 'text', textKey: 'title', x: 25, y: 120, width: 450, height: 110, fontStyle: 'cursive', fontSize: 48, zIndex: 50, textAlign: 'center' },
    { id: id('message'), type: 'text', textKey: 'message', x: 50, y: 245, width: 400, height: 90, fontStyle: 'serif', fontSize: 18, zIndex: 25, textAlign: 'center' },
    { id: id('meaning'), type: 'text', textKey: 'meaning', x: 60, y: 340, width: 380, height: 40, fontStyle: 'serif', fontSize: 15, color: '#78716c', zIndex: 25, textAlign: 'center' },
    { id: id('date'), type: 'calendar_link', x: 180, y: 395, width: 140, height: 70, color: accent, zIndex: 30 },
    ...(withVenue ? [{ id: id('venue'), type: 'venue_location', x: 140, y: 470, width: 220, height: 60, color: accent, zIndex: 30 }] : []),
    { id: id('code'), type: 'rsvp_code', x: 190, y: withVenue ? 535 : 490, width: 120, height: 50, color: '#78716c', zIndex: 30 },
  ];

  return {
    accentColor: accent,
    orientation: 'portrait',
    showGrid: true,
    snapToGrid: true,
    editorLang: 'en',
    pages: [{
      id: id('page'),
      name: 'Invitation',
      bgImage: null,
      backgroundColor: background,
      overlayOpacity: 0,
      overlayColor: '#ffffff',
      showIllustrations: false,
      showOuterOutline: false,
      frame: { visible: true, color: accent, thickness: 1, padding: 20 },
      content,
      items,
    }],
  };
}
