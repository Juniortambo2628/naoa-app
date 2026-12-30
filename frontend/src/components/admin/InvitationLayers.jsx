import { useEffect, useState } from 'react';
import { Reorder } from 'framer-motion';
import { FileText, FileImage, Square, MapPin, Calendar, Move, Ticket, GripVertical, Lock, Unlock, X, Flower2 } from 'lucide-react';
import { Button } from '@okjt/ui';
import { byLayerTopFirst } from '../../utils/invitationItems';

const TYPE_ICONS = { text: FileText, image: FileImage, frame: Square, venue_location: MapPin, calendar_link: Calendar, rsvp_code: Ticket, art: Flower2 };
const DRAWING_NAMES = { arch: 'Arch', bouquet: 'Proteas', spray: 'Leaves', band: 'Woven Border', rule: 'Divider', line: 'Line', ring: 'Ring' };

function layerName(item, index) {
  if (item.type === 'text') return item.textKey === 'title' ? 'Names' : item.textKey === 'message' ? 'Message' : 'Text Line';
  if (item.type === 'art') return DRAWING_NAMES[item.art] || 'Drawing';
  return {
    rsvp_code: 'RSVP Code', frame: 'Frame', calendar_link: 'Date', venue_location: 'Place', monogram: 'Initials',
  }[item.type] || `Picture ${index + 1}`;
}

/**
 * Layers panel: top layer first. Drag to restack (one undo step per drop),
 * click to select (Shift adds), lock/unlock, delete.
 */
export default function InvitationLayers({ items, selectedIds, onSelect, onReorder, onToggleLock, onDelete, renderTools }) {
  const sorted = byLayerTopFirst(items);
  const [order, setOrder] = useState(sorted.map((i) => i.id));
  const itemKey = sorted.map((i) => `${i.id}:${i.zIndex}`).join('|');

  // Follow outside changes (undo, add, delete) when not mid-drag.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- itemKey summarises `sorted`
  useEffect(() => setOrder(sorted.map((i) => i.id)), [itemKey]);

  const byId = Object.fromEntries(items.map((i) => [i.id, i]));
  return (
    <Reorder.Group axis="y" values={order} onReorder={setOrder} className="space-y-1" aria-label="Layers, top first">
      {order.filter((id) => byId[id]).map((id, index) => {
        const item = byId[id];
        const Icon = TYPE_ICONS[item.type] || Move;
        const selected = selectedIds.includes(id);
        const name = layerName(item, index);
        const tools = renderTools?.(item);
        return (
          <Reorder.Item
            key={id}
            value={id}
            id={`layer-${id}`}
            onDragEnd={() => onReorder(order)}
            // While its tools are open the row holds still, or a slider would drag it.
            dragListener={!tools}
            className={`rounded-xl px-2 transition-colors ${selected ? 'bg-contrast/10' : 'hover:bg-contrast/5'}`}
          >
            <div className="group flex items-center gap-2 py-1.5">
            <GripVertical className="w-4 h-4 text-tone-300 cursor-grab active:cursor-grabbing shrink-0" aria-hidden="true" />
            <button
              type="button"
              onClick={(e) => onSelect(id, { additive: e.shiftKey || e.metaKey || e.ctrlKey })}
              className="flex-1 min-w-0 flex items-center gap-2 text-left"
              aria-pressed={selected}
            >
              <Icon className="w-4 h-4 shrink-0 text-accent" aria-hidden="true" />
              <span className={`text-xs font-semibold truncate ${item.locked ? 'text-tone-500' : 'text-tone-700'}`}>{name}</span>
            </button>
            <Button edit
              size="icon-sm"
              icon={item.locked ? Lock : Unlock}
              onClick={() => onToggleLock(item)}
              className={item.locked ? '' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'}
              aria-label={item.locked ? `Unlock ${name}` : `Lock ${name}`}
              title={item.locked ? 'Unlock' : 'Lock position'}
            />
            <Button edit
              size="icon-sm"
              variant="danger"
              icon={X}
              onClick={() => onDelete(id)}
              className="opacity-0 group-hover:opacity-100 focus:opacity-100"
              aria-label={`Delete ${name}`}
              title="Delete"
            />
            </div>
            {tools}
          </Reorder.Item>
        );
      })}
    </Reorder.Group>
  );
}
