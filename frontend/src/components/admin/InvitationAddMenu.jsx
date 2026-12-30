import { Plus } from 'lucide-react';
import ToolbarMenu, { MenuHeading, MenuItem } from './ToolbarMenu';
import { DRAWING_KINDS, ELEMENT_KINDS } from './invitationElements';

/** "Add" on the designer's bar: details, words and drawings for this page. */
export default function InvitationAddMenu({ onAdd }) {
  const items = (kinds, close) => kinds.map((kind) => (
    <MenuItem key={kind.id} icon={kind.icon} onClick={() => { onAdd(kind.id); close(); }}>{kind.label}</MenuItem>
  ));
  return (
    <ToolbarMenu icon={Plus} label="Add" title="Add to This Page">
      {(close) => (
        <>
          {items(ELEMENT_KINDS, close)}
          <MenuHeading>Drawings</MenuHeading>
          {items(DRAWING_KINDS, close)}
        </>
      )}
    </ToolbarMenu>
  );
}
