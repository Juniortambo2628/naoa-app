import { RectangleHorizontal, RectangleVertical, Trash2 } from 'lucide-react';
import { Button, SegmentedControl } from '@okjt/ui';
import ImageUpload from '../ImageUpload';
import { getAssetUrl } from '../../../services/api';
import { ColorField, MoreTools, Section, SliderField, SwitchField, Swatches } from './PanelParts';

const SHAPES = [
  { value: 'portrait', label: 'Portrait', icon: RectangleVertical },
  { value: 'landscape', label: 'Landscape', icon: RectangleHorizontal },
];

// Paper tones, light to dark.
const PAPERS = [
  { hex: '#FFFFFF', name: 'White' }, { hex: '#FBF1E1', name: 'Cream' }, { hex: '#F3EDE1', name: 'Linen' }, { hex: '#F6E4DC', name: 'Blush' },
  { hex: '#DFE5D6', name: 'Sage' }, { hex: '#304B3C', name: 'Forest' }, { hex: '#4B1528', name: 'Burgundy' }, { hex: '#1F2A44', name: 'Midnight' },
];

const FADES = [
  ['', 'Even'], ['to bottom', 'Top to Bottom'], ['to top', 'Bottom to Top'], ['to right', 'Left to Right'], ['to left', 'Right to Left'], ['circle at center', 'From the Centre'],
];

function PictureFade({ design, updateDesign }) {
  const fading = !!design.overlayGradient;
  return (
    <>
      <SliderField label="Fade the Picture" unit="%" max={90} value={design.overlayOpacity ?? 10} onChange={(v) => updateDesign('overlayOpacity', v)} />
      <ColorField label="Fade Colour" value={(fading ? design.overlayGradientEndColor : null) || design.overlayColor || '#ffffff'} onChange={(hex) => updateDesign(fading ? 'overlayGradientEndColor' : 'overlayColor', hex)} />
      <label className="flex items-center justify-between gap-3 text-xs text-tone-600">
        Direction
        <select
          value={fading ? design.overlayGradientDirection || 'to bottom' : ''}
          onChange={(e) => {
            updateDesign('overlayGradient', !!e.target.value);
            if (e.target.value) updateDesign('overlayGradientDirection', e.target.value);
          }}
          className="rounded-xl border border-contrast/20 bg-solid px-2 py-1.5 text-xs text-ink outline-none focus:ring-2 focus:ring-accent/20"
        >
          {FADES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {fading && (
        <MoreTools label="Fade in Detail">
          <SwitchField label="Clear Start" checked={design.overlayGradientStartTransparent !== false} onChange={(on) => updateDesign('overlayGradientStartTransparent', on)} />
          {design.overlayGradientStartTransparent === false && <ColorField label="Start Colour" value={design.overlayGradientStartColor || '#ffffff'} onChange={(hex) => updateDesign('overlayGradientStartColor', hex)} />}
          <SwitchField label="Clear End" checked={design.overlayGradientEndTransparent} onChange={(on) => updateDesign('overlayGradientEndTransparent', on)} />
          <SliderField label="Starts At" unit="%" value={design.overlayGradientStartPos ?? 0} onChange={(v) => updateDesign('overlayGradientStartPos', v)} />
          <SliderField label="Ends At" unit="%" value={design.overlayGradientEndPos ?? 100} onChange={(v) => updateDesign('overlayGradientEndPos', v)} />
        </MoreTools>
      )}
    </>
  );
}

/** The card itself: its shape, what is behind the words, and its border. */
export default function PagePanel({ design, updateDesign }) {
  const frame = design.items.find((i) => i.type === 'frame');
  const setFrame = (changes) => updateDesign('frame', { ...(design.frame || {}), visible: true, ...changes });
  const background = design.backgroundColor || '#f5f5f4';
  return (
    <div className="space-y-7">
      <Section title="Shape">
        <SegmentedControl sliding fullWidth size="sm" aria-label="Orientation" options={SHAPES} value={design.orientation || 'portrait'} onChange={(value) => updateDesign('orientation', value)} />
      </Section>

      <Section title="Background">
        <Swatches label="Card colours" colors={PAPERS} value={background} onChange={(hex) => updateDesign('backgroundColor', hex)} />
        <ColorField label="Your Own" value={background} onChange={(hex) => updateDesign('backgroundColor', hex)} />
        {design.bgImage ? (
          <>
            <div className="flex items-center justify-between gap-3">
              <img src={getAssetUrl(design.bgImage)} alt="Your background" className="h-16 w-16 rounded-xl object-cover" />
              <Button size="sm" variant="danger" icon={Trash2} onClick={() => updateDesign('bgImage', null)}>Remove</Button>
            </div>
            <PictureFade design={design} updateDesign={updateDesign} />
          </>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-tone-600">Or a picture of your own</p>
            <ImageUpload onUpload={(url) => updateDesign('bgImage', url)} />
          </div>
        )}
      </Section>

      <Section title="Border">
        <SwitchField label="Frame" checked={!!frame} onChange={(visible) => updateDesign('frame', { ...(design.frame || {}), visible })} />
        {frame && (
          <>
            <ColorField label="Colour" value={frame.color || design.accentColor} onChange={(color) => setFrame({ color })} />
            <SliderField label="Thickness" min={1} max={10} value={frame.thickness || 1} onChange={(thickness) => setFrame({ thickness })} />
            <SliderField label="Margin" value={Math.round(design.frame?.padding ?? frame.x ?? 20)} onChange={(padding) => setFrame({ padding })} />
          </>
        )}
        <SwitchField label="Line at the Edge" checked={design.showOuterOutline} onChange={(on) => updateDesign('showOuterOutline', on)} />
        <SwitchField label="Couple Drawing" checked={design.showIllustrations} onChange={(on) => updateDesign('showIllustrations', on)} />
      </Section>
    </div>
  );
}
