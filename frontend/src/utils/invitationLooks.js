import { mix, contrastRatio } from './weddingPalette';

/*
 * The designer's ready-made templates. A template is a layout and a set of
 * colours; the words, languages, date and place stay the couple's own.
 *
 * Every element a template places has a `slot`, so the same page can be laid
 * out again when the card is turned from portrait to landscape.
 */

const text = (box, style = {}) => ({ box, style });

export const INVITATION_TEMPLATES = [
  {
    id: 'garden-arch',
    name: 'Garden Arch',
    description: 'An arch with proteas and script names',
    colors: { background: '#F3EDE1', accent: '#5C6F52', text: '#33402F', second: '#CF8F7C', panel: '#FFFDF8' },
    portrait: {
      art: [
        { slot: 'arch', art: 'arch', box: [60, 30, 380, 565], second: 'panel' },
        { slot: 'spray', art: 'spray', box: [180, 74, 140, 36] },
        { slot: 'bouquet-left', art: 'bouquet', box: [0, 435, 200, 190] },
        { slot: 'bouquet-right', art: 'bouquet', box: [300, 435, 200, 190], flip: true },
      ],
      eyebrow: text([130, 118, 240, 22], { fontStyle: 'sans', fontSize: 11, letterSpacing: 2 }),
      title: text([88, 142, 324, 128], { fontStyle: 'cursive', fontSize: 58, lineHeight: 1.05 }),
      body: text([112, 272, 276, 92], { fontStyle: 'serif', fontSize: 18 }),
      date: text([100, 368, 300, 32], { fontSize: 21 }),
      venue: text([130, 400, 240, 44], { fontSize: 16 }),
      code: text([195, 452, 110, 42], { fontSize: 14 }),
    },
    landscape: {
      art: [
        { slot: 'arch', art: 'arch', box: [112, 18, 400, 474], second: 'panel' },
        { slot: 'spray', art: 'spray', box: [252, 46, 120, 30] },
        { slot: 'bouquet-left', art: 'bouquet', box: [0, 310, 200, 190] },
        { slot: 'bouquet-right', art: 'bouquet', box: [425, 310, 200, 190], flip: true },
      ],
      eyebrow: text([202, 80, 220, 20], { fontStyle: 'sans', fontSize: 11, letterSpacing: 2 }),
      title: text([152, 100, 320, 106], { fontStyle: 'cursive', fontSize: 50, lineHeight: 1.05 }),
      body: text([170, 208, 285, 70], { fontStyle: 'serif', fontSize: 17 }),
      date: text([172, 282, 280, 30], { fontSize: 19 }),
      venue: text([202, 312, 220, 42], { fontSize: 15 }),
      code: text([257, 362, 110, 40], { fontSize: 13 }),
    },
  },
  {
    id: 'editorial',
    name: 'Editorial',
    description: 'Oversized serif names, set to one side',
    colors: { background: '#4B1528', accent: '#E0AE93', text: '#FBF1E7', second: '#E0AE93' },
    portrait: {
      art: [
        { slot: 'line-top', art: 'line', box: [40, 78, 420, 6] },
        { slot: 'line-bottom', art: 'line', box: [40, 508, 420, 6] },
      ],
      eyebrow: text([40, 24, 420, 18], { fontStyle: 'sans', fontSize: 11, letterSpacing: 2, textAlign: 'left' }),
      title: text([40, 104, 420, 262], { fontStyle: 'serif', fontSize: 92, lineHeight: 0.92, textAlign: 'left', verticalAlign: 'top' }),
      body: text([190, 382, 270, 112], { fontStyle: 'serif', fontSize: 19, textAlign: 'left', verticalAlign: 'top' }),
      date: text([40, 44, 420, 30], { fontSize: 18, textAlign: 'left' }),
      venue: text([40, 526, 270, 54], { fontSize: 18, textAlign: 'left' }),
      code: text([340, 526, 120, 54], { fontSize: 16, textAlign: 'right' }),
    },
    landscape: {
      art: [
        { slot: 'line-top', art: 'line', box: [40, 70, 545, 6] },
        { slot: 'line-bottom', art: 'line', box: [40, 408, 545, 6] },
      ],
      eyebrow: text([40, 18, 545, 18], { fontStyle: 'sans', fontSize: 11, letterSpacing: 2, textAlign: 'left' }),
      title: text([40, 90, 545, 196], { fontStyle: 'serif', fontSize: 88, lineHeight: 0.92, textAlign: 'left', verticalAlign: 'top' }),
      body: text([265, 298, 320, 98], { fontStyle: 'serif', fontSize: 18, textAlign: 'left', verticalAlign: 'top' }),
      date: text([40, 36, 545, 30], { fontSize: 18, textAlign: 'left' }),
      venue: text([40, 424, 380, 52], { fontSize: 18, textAlign: 'left' }),
      code: text([455, 424, 130, 52], { fontSize: 16, textAlign: 'right' }),
    },
  },
  {
    id: 'heritage',
    name: 'Heritage',
    description: 'Your initials between two woven borders',
    colors: { background: '#FBF1E1', accent: '#A8431F', text: '#3A2418', second: '#D99A2B' },
    portrait: {
      art: [
        { slot: 'band-top', art: 'band', box: [0, 0, 500, 42] },
        { slot: 'band-bottom', art: 'band', box: [0, 583, 500, 42] },
        { slot: 'ring', art: 'ring', box: [195, 66, 110, 110] },
        { slot: 'rule', art: 'rule', box: [165, 296, 170, 14] },
      ],
      monogram: text([203, 74, 94, 94], { fontStyle: 'serif', fontSize: 38 }),
      eyebrow: text([60, 178, 380, 20], { fontStyle: 'sans', fontSize: 11, letterSpacing: 2 }),
      title: text([40, 196, 420, 96], { fontStyle: 'serif', fontSize: 54, lineHeight: 0.98 }),
      body: text([80, 318, 340, 88], { fontStyle: 'serif', fontSize: 19 }),
      date: text([80, 412, 340, 34], { fontSize: 23 }),
      venue: text([90, 446, 320, 48], { fontSize: 17 }),
      code: text([185, 506, 130, 50], { fontSize: 16 }),
    },
    landscape: {
      art: [
        { slot: 'band-top', art: 'band', box: [0, 0, 625, 36] },
        { slot: 'band-bottom', art: 'band', box: [0, 464, 625, 36] },
        { slot: 'ring', art: 'ring', box: [267, 50, 90, 90] },
        { slot: 'rule', art: 'rule', box: [227, 224, 170, 14] },
      ],
      monogram: text([274, 57, 76, 76], { fontStyle: 'serif', fontSize: 31 }),
      eyebrow: text([100, 142, 425, 18], { fontStyle: 'sans', fontSize: 11, letterSpacing: 2 }),
      title: text([40, 156, 545, 66], { fontStyle: 'serif', fontSize: 50, lineHeight: 0.98 }),
      body: text([110, 242, 405, 66], { fontStyle: 'serif', fontSize: 18 }),
      date: text([130, 312, 365, 32], { fontSize: 21 }),
      venue: text([130, 344, 365, 46], { fontSize: 16 }),
      code: text([247, 398, 130, 48], { fontSize: 15 }),
    },
  },
];

export const templateById = (id) => INVITATION_TEMPLATES.find((t) => t.id === id);

const plainText = (html) => String(html ?? '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/gi, "'");

/** "Faith & Ian" → "F & I"; one name gives one letter. */
export function initialsOf(title) {
  const names = plainText(title).split(/\s*(?:&|\+|\band\b|\bna\b)\s*/i).map((n) => n.trim()).filter(Boolean);
  const letters = names.slice(0, 2).map((n) => [...n][0].toLocaleUpperCase());
  return letters.join(' & ');
}

/** A size at which the initials stay inside their ring. */
export function initialsSize(initials, { width = 90, fontSize = 36 }) {
  const wide = [...initials].reduce((sum, c) => sum + (c === ' ' ? 0.2 : /[WMÆŒ]/.test(c) ? 0.98 : /[IJ]/.test(c) ? 0.36 : 0.74), 0);
  return Math.min(fontSize, Math.floor((width * 0.8) / Math.max(wide, 1)));
}

// Scripts whose letters are as wide as they are tall, and that wrap anywhere.
const WIDE = /[\u1100-\u11FF\u2E80-\uD7FF\uF900-\uFAFF\uFF00-\uFFEF]/;

// How wide a letter is, as a part of its size, on average.
const LETTER = { cursive: 0.42, serif: 0.47, sans: 0.6 };

/** The largest size, up to `size`, at which the words fit their box. */
export function fitFontSize(words, { width, height, size, fontStyle = 'serif', lineHeight = 1.1, letterSpacing = 0, min = 11 }) {
  const list = plainText(words).split(/\s+/).filter(Boolean);
  for (let s = size; s > min; s -= 1) {
    const w = (word) => [...word].reduce((sum, c) => sum + s * (WIDE.test(c) ? 1 : LETTER[fontStyle]) + letterSpacing, 0);
    let lines = 1;
    let used = 0;
    let fits = true;
    for (const word of list) {
      const own = w(word);
      if (own > width && !WIDE.test(word)) fits = false;
      if (used && used + s * 0.25 + own > width) { lines += 1; used = 0; }
      used += own + (used ? s * 0.25 : 0);
      if (own > width) { lines += Math.ceil(own / width) - 1; used = own % width; }
    }
    if (fits && lines * s * lineHeight <= height) return s;
  }
  return min;
}

const place = ([x, y, width, height]) => ({ x, y, width, height });

/** The longest wording of a text, over all the card's languages: the one that has to fit. */
const longest = (content, key) => Object.values(content || {}).map((words) => plainText(words?.[key]))
  .reduce((a, b) => (b.length > a.length ? b : a), '');

const TEXT_SLOTS = ['title', 'message', 'eyebrow', 'monogram'];

/**
 * Where everything goes: { [slot]: geometry and type size }. The couple's own
 * extra lines share the message's space, below it.
 */
function geometry(template, page, orientation, details) {
  const layout = template[orientation === 'landscape' ? 'landscape' : 'portrait'];
  const slots = {};
  layout.art.forEach(({ slot, box }) => { slots[slot] = place(box); });

  const textSlot = (slot, key, box, style) => {
    const at = place(box);
    slots[slot] = { ...at, fontSize: fitFontSize(longest(page.content, key), { ...at, size: style.fontSize, ...style }) };
  };
  ['eyebrow', 'title'].forEach((key) => textSlot(key, key, layout[key].box, layout[key].style));
  if (layout.monogram) slots.monogram = { ...place(layout.monogram.box), fontSize: layout.monogram.style.fontSize };

  // A page without the date, place and code (page 2 onwards) gives their room to the words.
  const [x, y, width, height] = layout.body.box;
  const foot = Math.max(layout.venue.box[1] + layout.venue.box[3], layout.date.box[1] + layout.date.box[3]);
  const room = details ? height : Math.max(height, Math.min(foot, orientation === 'landscape' ? 400 : 500) - y);
  const extras = extraLines(page);
  const lineHeight = extras.length ? Math.min(26, (room * 0.6) / extras.length) : 0;
  textSlot('message', 'message', [x, y, width, room - lineHeight * extras.length], layout.body.style);
  extras.forEach((key, i) => {
    textSlot(`line:${key}`, key, [x, y + room - lineHeight * (extras.length - i), width, lineHeight], { ...layout.body.style, fontSize: Math.min(15, layout.body.style.fontSize) });
  });

  ['date', 'venue', 'code'].forEach((slot) => { slots[slot] = { ...place(layout[slot].box), fontSize: layout[slot].style.fontSize }; });
  return { layout, slots, extras };
}

/** Text the couple added themselves, in the order it reads on the card. */
const extraLines = (page) => (page.items || [])
  .filter((i) => i.type === 'text' && i.textKey && !TEXT_SLOTS.includes(i.textKey))
  .sort((a, b) => (a.y || 0) - (b.y || 0))
  .map((i) => i.textKey)
  .filter((key, i, all) => all.indexOf(key) === i);

let seq = 0;
const id = (slot) => `${slot.replace(/[^\w-]/g, '-')}_${Date.now()}_${seq++}`;

/**
 * The page in a template: its layout and colours, with the page's own words,
 * extra lines and added pictures kept.
 * @param {object} options.details - show the date, place and RSVP code (page 1)
 * @param {boolean} options.withCode - a Save the Date has no RSVP code
 * @returns {{ page: object, accentColor: string }}
 */
export function applyTemplate(page, templateId, { orientation = 'portrait', details = true, withCode = true } = {}) {
  const template = templateById(templateId);
  if (!template) return { page };
  const { colors } = template;
  const { layout, slots, extras } = geometry(template, page, orientation, details);
  const item = (slot, type, more) => ({ id: id(slot), type, slot, ...slots[slot], ...more });
  const hasEyebrow = (page.items || []).some((i) => i.textKey === 'eyebrow');
  const words = (slot, key, style, zIndex) => item(slot, 'text', { ...style, textKey: key, color: colors.text, zIndex, fontSize: slots[slot].fontSize });
  const detail = (slot, type) => item(slot, type, { ...layout[slot].style, look: 'plain', textColor: colors.text, zIndex: 40 });

  const items = [
    ...layout.art.map(({ slot, art, second = 'second', flip }) => item(slot, 'art', { art, flip, color2: colors[second], zIndex: art === 'arch' ? 6 : 12 })),
    ...(layout.monogram ? [item('monogram', 'monogram', { fontStyle: 'serif', zIndex: 20 })] : []),
    ...(hasEyebrow ? [words('eyebrow', 'eyebrow', layout.eyebrow.style, 45)] : []),
    words('title', 'title', layout.title.style, 50),
    words('message', 'message', layout.body.style, 30),
    ...extras.map((key) => words(`line:${key}`, key, layout.body.style, 31)),
    ...(details ? [detail('date', 'calendar_link'), detail('venue', 'venue_location'), ...(withCode ? [detail('code', 'rsvp_code')] : [])] : []),
    // Pictures they uploaded stay, on top.
    ...(page.items || []).filter((i) => i.type === 'image').map((i, n) => ({ ...i, zIndex: 60 + n })),
  ];

  return {
    accentColor: colors.accent,
    page: {
      ...page,
      template: templateId,
      bgImage: null,
      backgroundColor: colors.background,
      overlayOpacity: 0,
      showIllustrations: false,
      showOuterOutline: false,
      showBorder: false,
      frame: { ...(page.frame || {}), visible: false, color: colors.accent },
      items,
    },
  };
}

/** Lay a page out for the other orientation: a template's own places, anything else kept on the card. */
export function relayout(page, orientation) {
  const [width, height] = orientation === 'landscape' ? [625, 500] : [500, 625];
  const template = templateById(page.template);
  const slots = template
    ? geometry(template, page, orientation, page.items.some((i) => i.slot === 'date')).slots
    : {};
  return {
    ...page,
    items: (page.items || []).map((item) => {
      if (item.slot && slots[item.slot]) return { ...item, ...slots[item.slot] };
      if (item.type === 'frame') {
        const margin = page.frame?.padding ?? 20;
        return { ...item, x: margin, y: margin, width: width - margin * 2, height: height - margin * 2 };
      }
      const w = Math.min(item.width || 0, width);
      const h = Math.min(item.height || 0, height);
      return { ...item, width: w, height: h, x: Math.max(0, Math.min(item.x || 0, width - w)), y: Math.max(0, Math.min(item.y || 0, height - h)) };
    }),
  };
}

/** A colour combination over the whole page: card, words and drawings, so nothing is left unreadable. */
export function recolour(page, { background, accent, text: ink }) {
  const light = contrastRatio(background, '#FFFFFF') < 3;
  const panel = mix(background, '#FFFFFF', light ? 0.6 : 0.08);
  return {
    ...page,
    backgroundColor: background,
    frame: { ...(page.frame || {}), color: accent },
    items: (page.items || []).map((item) => {
      if (item.type === 'text') return { ...item, color: ink };
      if (item.type === 'frame') return { ...item, color: accent };
      if (item.type === 'art') return { ...item, color: undefined, color2: item.art === 'arch' ? panel : mix(accent, light ? '#FFFFFF' : '#000000', 0.45) };
      if (item.look === 'plain') return { ...item, textColor: ink, color: undefined };
      if (item.type === 'monogram') return { ...item, color: undefined };
      return item;
    }),
  };
}
