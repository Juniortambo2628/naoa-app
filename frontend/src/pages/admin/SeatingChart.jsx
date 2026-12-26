import { useState, useEffect, useRef } from 'react';
import { Overlay, Button } from '@okjt/ui';
import { AdminInput, AdminModal, AdminPageHero, EmptyState, useAdminAction, useRowSelection, useSearch } from '@okjt/dashboard';
import { motion, AnimatePresence } from 'framer-motion';
import { guestService, tableService, eventService } from '../../services/api';
import EventPicker from '../../components/admin/EventPicker';
import { Plus, Users, UserPlus, Trash2, Maximize2, Armchair } from 'lucide-react';
import Page, { Tile } from '../../components/admin/Page';



// GuestItem with Portal Menu
function GuestItem({ guest, tables, onAssign }) {
  const [showMenu, setShowMenu] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const buttonRef = useRef(null);
  
  const plusOnesCount = guest.plus_ones?.length || 0;

  const handleToggleMenu = (e) => {
    e.stopPropagation();
    if (!showMenu && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      // The menu is position: fixed, so viewport coordinates (works inside the
      // side panel and the mobile bottom sheet, which scroll on their own).
      setMenuPos({
        top: Math.min(rect.bottom + 5, window.innerHeight - 260),
        left: Math.max(8, rect.right - 224), // Align right edge (w-56 = 224px)
      });
    }
    setShowMenu(!showMenu);
  };

  // Close menu when clicking outside (handled by overlay in Portal)

  return (
    <>
        <div className="flex items-center justify-between gap-2 border-b border-tone-100 py-2">
            <div className="min-w-0">
                <div>
                    <p className="text-sm font-medium text-tone-700">{guest.name}</p>
                    <div className="flex items-center gap-2">
                        <p className="text-xs text-tone-500">{guest.group}</p>
                        {plusOnesCount > 0 && (
                            <span className="text-xs text-tone-500">
                                +{plusOnesCount}
                            </span>
                        )}
                    </div>
                    {plusOnesCount > 0 && (
                        <p className="text-xs text-tone-500 mt-0.5">
                            {guest.plus_ones.map(po => po.name).join(', ')}
                        </p>
                    )}
                </div>
            </div>
            
            <Button edit
                ref={buttonRef}
                size="icon-sm"
                className="shrink-0"
                icon={UserPlus}
                aria-label={`Choose a table for ${guest.name}`}
                title="Choose a table"
                onClick={handleToggleMenu}
            />
        </div>

        {/* Portal Menu */}
        <AnimatePresence>
            {showMenu && (
                <Overlay onClose={() => setShowMenu(false)} backdropClassName="" className="" lockScroll={false}>
                     <motion.div 
                        initial={{ opacity: 0, scale: 0.95, y: -10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: -10 }}
                        transition={{ duration: 0.1 }}
                        style={{ top: menuPos.top, left: menuPos.left }}
                        className="fixed w-56 bg-solid rounded-xl border border-tone-100 z-[101] overflow-hidden"
                     >
                        <div className="bg-tone-50 px-3 py-2 border-b border-tone-100">
                            <p className="text-xs font-semibold text-tone-500">Choose a Table</p>
                        </div>
                        <div className="max-h-60 overflow-y-auto py-1">
                            {tables.length > 0 ? (
                                tables.map(table => {
                                    const isFull = (table.guests?.length || 0) >= table.capacity;
                                    return (
                                        <button
                                            key={table.id}
                                            onClick={() => { onAssign(guest.id, table.id); setShowMenu(false); }}
                                            disabled={isFull}
                                            className={`w-full text-left px-4 py-2 text-sm flex items-center justify-between transition-colors
                                                ${isFull ? 'opacity-50 cursor-not-allowed text-tone-400' : 'text-tone-700 hover:bg-paper-warm hover:text-accent'}
                                            `}
                                        >
                                            <span>{table.name}</span>
                                            <span className="text-xs bg-tone-100 px-1.5 py-0.5 rounded text-tone-500">
                                                {table.guests?.length || 0}/{table.capacity}
                                            </span>
                                        </button>
                                    );
                                })
                            ) : (
                                <div className="px-4 py-3 text-sm text-tone-400 text-center italic">
                                    No tables created yet
                                </div>
                            )}
                        </div>
                     </motion.div>
                </Overlay>
            )}
        </AnimatePresence>
    </>
  );
}

/** One table: its name, how full it is and who's there. Picking it puts its actions on the bar. */
function TableTile({ table, picked, onPick, onOpen }) {
    const seated = table.guests?.length || 0;
    const isFull = seated >= table.capacity;

    return (
        <Tile picked={picked} className="cursor-pointer hover:border-accent" onClick={(e) => { if (!e.target.closest('button')) onPick(); }}>
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                    <button type="button" aria-pressed={picked} onClick={onPick} className="max-w-full truncate rounded text-left font-semibold text-ink">{table.name}</button>
                    <p className="text-sm text-tone-500">{seated} of {table.capacity} seats{isFull ? ', full' : ''}</p>
                </div>
                <button type="button" onClick={onOpen} aria-haspopup="dialog" aria-label={`Who’s at ${table.name}`} title="Who’s here" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-tone-500 transition-colors hover:bg-contrast/5 hover:text-ink">
                    <Maximize2 className="h-4 w-4" aria-hidden="true" />
                </button>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-tone-200">
                <div className={`h-full rounded-full ${isFull ? 'bg-accent' : 'bg-positive'}`} style={{ width: `${Math.min(100, (seated / table.capacity) * 100)}%` }} />
            </div>
            <p className="mt-3 truncate text-sm text-tone-600">{seated ? table.guests.map((g) => g.name).join(', ') : 'No one here yet'}</p>
        </Tile>
    );
}

/** Who's at a table, with each guest's "Remove". */
function TableDialog({ table, onClose, onUnassign }) {
    return (
        <AdminModal isOpen={!!table} onClose={onClose} title={table ? `${table.name}: ${table.guests?.length || 0} of ${table.capacity} seats` : ''}>
            {table && (table.guests?.length ? (
                <ul className="divide-y divide-tone-100">
                    {table.guests.map((guest) => (
                        <li key={guest.id} className="flex items-center justify-between gap-3 py-2.5">
                            <div className="min-w-0">
                                <p className="truncate font-medium text-ink">{guest.name}</p>
                                {guest.group && <p className="text-sm text-tone-500">{guest.group}</p>}
                            </div>
                            <Button edit size="sm" variant="danger" icon={Trash2} onClick={() => onUnassign(guest.id)} aria-label={`Remove ${guest.name} from ${table.name}`}>Remove</Button>
                        </li>
                    ))}
                </ul>
            ) : (
                <EmptyState icon={Users} message="No one here yet. Choose a table for each guest in the Unassigned list." />
            ))}
        </AdminModal>
    );
}

export default function SeatingChart() {
  const [guests, setGuests] = useState([]);
  const [tables, setTables] = useState([]);
  const [, setLoading] = useState(true);
  const { searchQuery } = useSearch();
  
  // New Table Form
  const [newTable, setNewTable] = useState({ name: '', capacity: 10, type: 'round' });
  const [isAdding, setIsAdding] = useState(false);
  
  // Selected Table for Modal
  const [selectedTable, setSelectedTable] = useState(null);
  // Which event's seating plan; null is the wedding day.
  const [eventId, setEventId] = useState(null);

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  const fetchData = async () => {
    try {
        // Off the wedding day, only that event's guests, with their seat there.
        const [guestRes, tableRes] = await Promise.all([
            eventId ? eventService.getGuests(eventId) : guestService.getAll(),
            tableService.getAll(eventId)
        ]);
        setGuests(eventId ? guestRes.data?.guests || [] : guestRes.data.data || guestRes.data || []);
        
        // Ensure table.guests is populated (backend should return it with eager load)
        setTables(tableRes.data || []);
    } catch (err) {
        console.error(err);
    }
    setLoading(false);
  };

  const assignGuest = useAdminAction((guestId, tableId) => tableService.assignGuest(tableId, guestId), {
      error: 'Failed to assign guest',
      onSuccess: () => fetchData(),
  });
  const unassignGuest = useAdminAction((guestId) => tableService.unassignGuest(guestId, eventId), {
      error: 'Failed to unassign guest',
      onSuccess: () => fetchData(),
  });
  const addTable = useAdminAction(
      // Default position (not used in list view but kept for model compat)
      () => tableService.create({ ...newTable, x: 100, y: 100 }, eventId),
      {
          key: () => 'add-table',
          error: 'Failed to add table',
          onSuccess: () => {
              setNewTable({ name: '', capacity: 10, type: 'round' });
              setIsAdding(false);
              fetchData();
          },
      },
  );
  const deleteTable = useAdminAction((id) => tableService.delete(id), {
      confirm: 'Delete this table? Assigned guests will be unassigned.',
      error: 'Failed to delete table',
      onSuccess: (_, id) => {
          fetchData();
          if (selectedTable?.id === id) setSelectedTable(null);
      },
  });
  const handleAssignGuest = assignGuest.run;
  const handleUnassignGuest = unassignGuest.run;

  const unassignedGuests = guests
    .filter(g => !g.table_id)
    .filter(g => g.name.toLowerCase().includes((searchQuery || '').toLowerCase()));

  const pick = useRowSelection(tables, (table) => ({
    label: table.name,
    actions: [
      { id: 'see-table', label: 'Who’s here', icon: Users, variant: 'secondary', readOnly: true, onClick: () => setSelectedTable(table) },
      { id: 'delete-table', label: 'Delete', icon: Trash2, variant: 'danger', action: deleteTable, args: [table.id] },
    ],
  }));

  // Derive active selected table from state to get updates
  const activeSelectedTable = selectedTable ? tables.find(t => t.id === selectedTable.id) : null;

  return (
    <Page
        title="Tables"
        card={{ title: 'Tables' }}
        selection={pick.selection}
        panel={{
          title: 'Unassigned Guests',
          icon: Users,
          subtitle: `${unassignedGuests.length} ${unassignedGuests.length === 1 ? 'guest' : 'guests'} still to seat`,
          sheetLabel: `Unassigned guests (${unassignedGuests.length})`,
          content: (
            <div>
              {unassignedGuests.map(guest => (
                <GuestItem key={guest.id} guest={guest} tables={tables} onAssign={handleAssignGuest} />
              ))}
              {unassignedGuests.length === 0 && (
                <div className="text-center py-8 text-tone-500 text-sm">
                  {searchQuery ? 'No guests match your search' : 'Everyone has a seat'}
                </div>
              )}
            </div>
          ),
        }}
        actions={[
          {
            id: 'add-table',
            label: 'Add Table',
            icon: Plus,
            variant: 'secondary',
            onClick: () => setIsAdding(true),
          },
        ]}
        hero={
          <>
            <AdminPageHero
              title="Seating Chart"
              description="Who sits where"
              breadcrumb="Seating Chart"
            />
            <EventPicker value={eventId} onChange={(id) => { setSelectedTable(null); setEventId(id); }} label="Seating for" />
          </>
        }
        search="Search guests…"
      >
        {tables.length === 0 ? (
          <EmptyState icon={Armchair} message="No tables yet" action={{ label: 'Create your first table', icon: Plus, onClick: () => setIsAdding(true) }} />
        ) : (
          <div className="grid grid-cols-1 gap-3 @md:grid-cols-2 @3xl:grid-cols-3">
            {tables.map((table) => (
              <TableTile
                key={table.id}
                table={table}
                picked={pick.table.selectedId === table.id}
                onPick={() => pick.table.onSelect(pick.table.selectedId === table.id ? null : table.id)}
                onOpen={() => setSelectedTable(table)}
              />
            ))}
          </div>
        )}

        <TableDialog table={activeSelectedTable} onClose={() => setSelectedTable(null)} onUnassign={handleUnassignGuest} />

        <AdminModal isOpen={isAdding} onClose={() => setIsAdding(false)} title="Add a table">
          <form onSubmit={(e) => { e.preventDefault(); addTable.run(); }} className="space-y-4">
            <AdminInput label="Table name" required value={newTable.name} onChange={(e) => setNewTable({ ...newTable, name: e.target.value })} placeholder="e.g. Table 5, Bride’s family" />
            <AdminInput label="Seats" type="number" min="1" required value={Number.isNaN(newTable.capacity) ? '' : newTable.capacity} onChange={(e) => setNewTable({ ...newTable, capacity: parseInt(e.target.value, 10) })} />
            <Button edit type="submit" variant="secondary" fullWidth icon={Plus} loading={addTable.pending}>Add the table</Button>
          </form>
        </AdminModal>
    </Page>
  );
}
