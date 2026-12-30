import { WEDDING_PALETTE, PALETTE_COMBINATIONS, colorVariations } from '../../../utils/weddingPalette';
import { INVITATION_TEMPLATES } from '../../../utils/invitationLooks';
import { ColorField, Section, Swatches } from './PanelParts';

// The templates' own colours first, so they can be mixed and matched.
const COMBINATIONS = [
  ...INVITATION_TEMPLATES.map(({ id, name, colors }) => ({ id, name, ...colors })),
  ...PALETTE_COMBINATIONS,
];

/** Colours for the whole card: a ready combination, or just the accent. */
export default function ColoursPanel({ design, presetColors, updateDesign, onCombination }) {
  const accent = design.accentColor || '#A67B5B';
  const is = (a, b) => (a || '').toUpperCase() === b.toUpperCase();
  return (
    <div className="space-y-7">
      <Section title="Combinations" hint="Card, words and drawings together.">
        <div className="grid grid-cols-3 items-start gap-x-2 gap-y-3">
          {COMBINATIONS.map((combo) => {
            const on = is(design.backgroundColor, combo.background) && is(accent, combo.accent);
            return (
              <button key={combo.id} type="button" aria-pressed={on} title={combo.description} onClick={() => onCombination(combo)} className="group text-center focus:outline-none">
                <span
                  className={`flex h-12 items-center justify-center gap-1.5 rounded-xl border border-contrast/20 group-focus-visible:ring-2 group-focus-visible:ring-accent ${on ? 'outline outline-2 outline-offset-2 outline-accent' : ''}`}
                  style={{ backgroundColor: combo.background }}
                >
                  <span className="font-serif text-lg leading-none" style={{ color: combo.text }}>Aa</span>
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: combo.accent }} />
                </span>
                <span className="mt-1.5 block text-xs leading-tight text-tone-600">{combo.name}</span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Accent Colour" hint="Drawings, borders and initials.">
        <Swatches
          label="Accent colours" value={accent} onChange={(hex) => updateDesign('accentColor', hex)}
          colors={[...WEDDING_PALETTE, ...presetColors.slice(0, 5).map((hex) => ({ hex }))]}
        />
        <div role="group" aria-label="Lighter and darker" className="flex overflow-hidden rounded-lg">
          {colorVariations(accent).map((v) => (
            <button key={v.step} type="button" title={v.hex} aria-label={`Accent ${v.hex}`} onClick={() => updateDesign('accentColor', v.hex)} className="h-6 flex-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white" style={{ backgroundColor: v.hex }} />
          ))}
        </div>
        <ColorField label="Your Own" value={accent} onChange={(hex) => updateDesign('accentColor', hex)} />
      </Section>
    </div>
  );
}
