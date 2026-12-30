import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, ChevronsDown, ChevronsUp,
} from 'lucide-react';
import { Button, SegmentedControl } from '@okjt/ui';
import { ColorField, MoreTools, SliderField, SwitchField } from './PanelParts';

const H_ALIGN = [
  { value: 'left', icon: AlignLeft, ariaLabel: 'Align left' },
  { value: 'center', icon: AlignCenter, ariaLabel: 'Align center' },
  { value: 'right', icon: AlignRight, ariaLabel: 'Align right' },
];
const V_ALIGN = [
  { value: 'top', icon: ArrowUpToLine, ariaLabel: 'Align top' },
  { value: 'middle', icon: AlignJustify, ariaLabel: 'Align middle' },
  { value: 'bottom', icon: ArrowDownToLine, ariaLabel: 'Align bottom' },
];
const FONTS = [
  { value: 'cursive', label: <span className="font-script text-base leading-none">Script</span>, ariaLabel: 'Script' },
  { value: 'serif', label: <span className="font-serif text-base leading-none">Serif</span>, ariaLabel: 'Serif' },
  { value: 'sans', label: 'Sans', ariaLabel: 'Sans' },
];
const ORDER = [
  { direction: 'to_front', icon: ChevronsUp, label: 'Bring to Front' },
  { direction: 'forward', icon: ArrowUp, label: 'Bring Forward' },
  { direction: 'backward', icon: ArrowDown, label: 'Send Backward' },
  { direction: 'to_back', icon: ChevronsDown, label: 'Send to Back' },
];

const Row = ({ label, children }) => (
  <div className="flex items-center justify-between gap-2">
    <span className="text-xs text-tone-600">{label}</span>
    {children}
  </div>
);

/** How the picked words look: shown under the field they belong to. */
export function TextTools({ item, accentColor, onChange }) {
  const font = item.fontStyle || (item.textKey === 'title' ? 'cursive' : 'serif');
  return (
    <div className="space-y-4" role="group" aria-label="How these words look">
      <SegmentedControl sliding fullWidth size="sm" aria-label="Font" options={FONTS} value={font} onChange={(fontStyle) => onChange({ fontStyle })} />
      <SliderField label="Size" min={10} max={120} value={item.fontSize || 16} onChange={(fontSize) => onChange({ fontSize })} />
      <ColorField label="Colour" value={item.color || (item.textKey === 'title' ? accentColor : '#4b5563')} onChange={(color) => onChange({ color })} />
      <Row label="Across">
        <SegmentedControl sliding size="sm" aria-label="Horizontal alignment" options={H_ALIGN} value={item.textAlign || 'center'} onChange={(textAlign) => onChange({ textAlign })} />
      </Row>
      <MoreTools label="Spacing and Opacity">
        <Row label="Up and Down">
          <SegmentedControl sliding size="sm" aria-label="Vertical alignment" options={V_ALIGN} value={item.verticalAlign || 'middle'} onChange={(verticalAlign) => onChange({ verticalAlign })} />
        </Row>
        <SliderField label="Letter Spacing" max={10} value={item.letterSpacing || 0} onChange={(letterSpacing) => onChange({ letterSpacing })} />
        <SliderField label="Line Height" unit="" min={0.8} max={2} step={0.05} value={item.lineHeight || 1.1} onChange={(lineHeight) => onChange({ lineHeight })} />
        <SliderField label="Indent" value={item.paddingLeft || 0} onChange={(paddingLeft) => onChange({ paddingLeft })} />
        <SliderField label="Opacity" unit="%" value={item.opacity ?? 100} onChange={(opacity) => onChange({ opacity })} />
      </MoreTools>
    </div>
  );
}

/** Tools for any other element: its colour, size, order and opacity. */
export function ElementTools({ item, accentColor, onChange, onOrder }) {
  const colour = item.type !== 'image';
  const words = item.look === 'plain';
  const sized = ['rsvp_code', 'calendar_link', 'venue_location', 'monogram'].includes(item.type);
  return (
    <div className="space-y-4" role="group" aria-label="The picked element">
      <Row label="Order">
        <span className="flex gap-1">
          {ORDER.map(({ direction, icon, label }) => (
            <Button key={direction} size="icon-sm" icon={icon} title={label} aria-label={label} onClick={() => onOrder(direction)} />
          ))}
        </span>
      </Row>
      {colour && (
        <ColorField label="Colour" value={(words ? item.textColor : item.color) || accentColor || '#A67B5B'} onChange={(color) => onChange(words ? { textColor: color } : { color })} />
      )}
      {item.type === 'art' && item.color2 && <ColorField label="Second Colour" value={item.color2} onChange={(color2) => onChange({ color2 })} />}
      {item.type === 'frame' && <SliderField label="Thickness" min={1} max={20} value={item.thickness || 1} onChange={(thickness) => onChange({ thickness })} />}
      {sized && <SliderField label="Size" min={10} max={72} value={item.fontSize || { rsvp_code: 18, calendar_link: 11, venue_location: 15 }[item.type] || 36} onChange={(fontSize) => onChange({ fontSize })} />}
      {item.type === 'art' && <SwitchField label="Mirror" checked={item.flip} onChange={(flip) => onChange({ flip })} />}
      <SliderField label="Opacity" unit="%" value={item.opacity ?? 100} onChange={(opacity) => onChange({ opacity })} />
    </div>
  );
}
