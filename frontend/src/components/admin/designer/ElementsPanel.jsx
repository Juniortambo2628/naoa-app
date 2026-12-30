import { useEffect, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { Button } from '@okjt/ui';
import ImageUpload from '../ImageUpload';
import InvitationLayers from '../InvitationLayers';
import { ELEMENT_KINDS, DRAWING_KINDS } from '../invitationElements';
import { Section } from './PanelParts';
import { ElementTools, TextTools } from './ItemTools';

function Tile({ icon, label, ...props }) {
  const Icon = icon;
  return (
  <button type="button" className="flex flex-col items-center gap-1.5 rounded-xl px-1 py-2.5 text-center text-xs leading-tight text-tone-600 transition-colors hover:bg-contrast/10 hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent aria-expanded:bg-contrast/10" {...props}>
    <Icon className="h-5 w-5 text-accent" aria-hidden="true" />
    {label}
  </button>
  );
}

/** What can go on the card, then what is on it: the top one first. */
export default function ElementsPanel({ design, selectedIds = [], selectedItemId, onSelect, onAddElement, addItem, deleteItem, handleDesignUpdate, onItemChange }) {
  const [uploading, setUploading] = useState(false);
  useEffect(() => {
    if (selectedItemId) document.getElementById(`layer-${selectedItemId}`)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [selectedItemId]);
  const change = (changes) => onItemChange(selectedItemId, changes);
  return (
    <div className="space-y-7">
      <Section title="Add">
        <div className="-mx-1 grid grid-cols-3 gap-1">
          {[...ELEMENT_KINDS, ...DRAWING_KINDS].map((kind) => <Tile key={kind.id} icon={kind.icon} label={kind.label} onClick={() => onAddElement(kind.id)} />)}
          <Tile icon={ImagePlus} label="Picture" aria-expanded={uploading} onClick={() => setUploading((v) => !v)} />
        </div>
        {uploading && <ImageUpload onUpload={(url) => { addItem('image', { src: url, height: 120 }); setUploading(false); }} />}
      </Section>

      <Section title="On the Card" hint="Drag to change what sits on top. Shift-click picks several.">
        <InvitationLayers
          items={design.items}
          selectedIds={selectedIds}
          onSelect={onSelect}
          onReorder={(ids) => handleDesignUpdate('reorder_layers', ids)}
          onToggleLock={(item) => handleDesignUpdate('update_item', { id: item.id, locked: !item.locked })}
          onDelete={deleteItem}
          renderTools={(item) => item.id === selectedItemId && (
            <div className="space-y-4 px-1 pb-3 pt-2">
              {item.type === 'text' && <TextTools item={item} accentColor={design.accentColor} onChange={change} />}
              {item.type !== 'text' && <ElementTools item={item} accentColor={design.accentColor} onChange={change} onOrder={(direction) => handleDesignUpdate('move_item', { id: item.id, direction })} />}
            </div>
          )}
        />
        {!design.items.length && <Button fullWidth onClick={() => onAddElement('text_line')}>Add a Text Line</Button>}
      </Section>
    </div>
  );
}
