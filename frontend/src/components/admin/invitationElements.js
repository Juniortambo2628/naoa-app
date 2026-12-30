import { Calendar, MapPin, AlignLeft, Square, Ticket, Flower2, Leaf, Minus, DoorOpen } from 'lucide-react';

/** Elements that can be added to an invitation page (sidebar, toolbar, right-click menu). */
export const ELEMENT_KINDS = [
  { id: 'text_line', label: 'Text Line', icon: AlignLeft },
  { id: 'calendar_link', label: 'Date', icon: Calendar },
  { id: 'venue_location', label: 'Place', icon: MapPin },
  { id: 'rsvp_code', label: 'RSVP Code', icon: Ticket },
  { id: 'frame', label: 'Frame', icon: Square },
];

/** Drawings in the card's accent colour (see designer/InvitationArt). */
export const DRAWING_KINDS = [
  { id: 'art_bouquet', label: 'Proteas', icon: Flower2 },
  { id: 'art_spray', label: 'Leaves', icon: Leaf },
  { id: 'art_rule', label: 'Divider', icon: Minus },
  { id: 'art_arch', label: 'Arch', icon: DoorOpen },
];

/**
 * Item to insert for an element kind, plus the default text for text lines.
 * @returns {{ type: string, extra: object, text?: string }}
 */
export function elementPreset(kind, design) {
  const preset = presetFor(kind, design);
  if (!preset || !design.template) return preset;
  // On a template the new element takes the card's own colours, so it can be read on a dark one too.
  const ink = design.items?.find((i) => i.textKey === 'message' || i.textKey === 'title')?.color;
  if (preset.type === 'text') return { ...preset, extra: { ...preset.extra, color: ink, italic: undefined } };
  if (['rsvp_code', 'calendar_link', 'venue_location'].includes(preset.type)) {
    return { ...preset, extra: { ...preset.extra, look: 'plain', textColor: ink, fontSize: 18, width: Math.max(preset.extra.width, 200) } };
  }
  return preset;
}

const DRAWING_SIZES = { bouquet: [160, 160], spray: [160, 40], rule: [170, 14], arch: [320, 460] };

function presetFor(kind, design) {
  const landscape = design.orientation === 'landscape';
  if (kind.startsWith('art_')) {
    const art = kind.slice(4);
    const [width, height] = DRAWING_SIZES[art];
    const second = design.items?.find((i) => i.type === 'art' && i.art !== 'arch' && i.color2)?.color2;
    return {
      type: 'art',
      extra: { art, width, height, x: ((landscape ? 625 : 500) - width) / 2, y: 20, ...(art === 'bouquet' ? { color2: second || '#CF8F7C' } : {}), ...(art === 'arch' ? { zIndex: 6 } : {}) },
    };
  }
  switch (kind) {
    case 'text_line': {
      const id = `final_${Date.now()}`;
      return {
        type: 'text',
        extra: { id, textKey: id, width: 300, height: 40, fontStyle: 'serif', fontSize: 16, x: 100, y: 450, italic: true },
        text: 'invite to follow',
      };
    }
    case 'rsvp_code':
      return { type: 'rsvp_code', extra: { width: 120, height: 60 } };
    case 'calendar_link':
      return { type: 'calendar_link', extra: { width: 140, height: 70 } };
    case 'venue_location':
      return { type: 'venue_location', extra: { width: 220, height: 72, x: 140, y: 250 } };
    case 'frame':
      return {
        type: 'frame',
        extra: {
          width: landscape ? 585 : 460,
          height: landscape ? 460 : 585,
          x: 20,
          y: 20,
          color: design.accentColor,
          thickness: 2,
        },
      };
    default:
      return null;
  }
}
