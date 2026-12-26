import { useState, useRef, useEffect } from 'react';
import useRole from '../../hooks/useRole';
import { Badge, confirmAction, labelCase } from '@okjt/ui';
import { EditableFieldset, EmptyState } from '@okjt/dashboard';
import { Users, Check, AlertCircle, Loader2 } from 'lucide-react';
import { PickRow, PickMark } from './Page';
import { RSVP_STATUSES, RSVP_ORDER, RSVP_TONES, rsvpStatus, isInviteSent } from '../../utils/rsvp';

const RESET_RSVP = { rsvp_status: 'pending', rsvp_message: null, dietary_notes: null };

// Lets admins record RSVPs received verbally (call, in person, etc.).
function RsvpStatusSelect({ guest, onUpdateGuest }) {
  const status = guest.rsvp_status || 'pending';
  const handleChange = async (e) => {
    const next = e.target.value;
    if (next === status) return;
    if (!await confirmAction(`Mark ${guest.name} as ${RSVP_STATUSES[next].label.toLowerCase()}?`)) return;
    onUpdateGuest(guest, next === 'pending' ? RESET_RSVP : { rsvp_status: next });
  };
  const { canEdit } = useRole();
  return (
    <select
      value={status}
      onChange={handleChange}
      disabled={!canEdit}
      title="Set RSVP status manually"
      aria-label={`RSVP status for ${guest.name}`}
      className={`px-2 py-1 rounded-full border text-[11px] font-bold cursor-pointer disabled:cursor-default disabled:appearance-none focus:outline-none focus:ring-2 focus:ring-accent ${rsvpStatus(status).badge}`}
    >
      {RSVP_ORDER.map((id) => <option key={id} value={id}>{labelCase(RSVP_STATUSES[id].label)}</option>)}
    </select>
  );
}

/** Per-cell save state for the spreadsheet: saving → saved ✓ / error !. */
function useCellStatus(onInlineSave) {
  const [status, setStatus] = useState({});
  const timers = useRef({});
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);

  const save = async (guest, field, value) => {
    const key = `${guest.id}:${field}`;
    setStatus((s) => ({ ...s, [key]: 'saving' }));
    try {
      const result = await onInlineSave(guest, field, value);
      setStatus((s) => ({ ...s, [key]: result === 'unchanged' ? undefined : 'saved' }));
      clearTimeout(timers.current[key]);
      timers.current[key] = setTimeout(() => setStatus((s) => ({ ...s, [key]: undefined })), 1800);
    } catch {
      setStatus((s) => ({ ...s, [key]: 'error' }));
    }
  };
  return [status, save];
}

function CellStatus({ state }) {
  if (!state) return null;
  const map = {
    saving: { Icon: Loader2, className: 'text-tone-400 animate-spin', label: 'Saving' },
    saved: { Icon: Check, className: 'text-green-600', label: 'Saved' },
    error: { Icon: AlertCircle, className: 'text-red-600', label: 'Not saved — edit again to retry' },
  }[state];
  return (
    <span className="absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" title={map.label} role="status" aria-label={map.label}>
      <map.Icon className={`w-3.5 h-3.5 ${map.className}`} />
    </span>
  );
}

const cellInput = 'w-full h-10 px-3 pr-6 bg-transparent outline-none focus:bg-surface focus:ring-inset focus:ring-2 focus:ring-accent/50 transition-all text-tone-700';

/** Spreadsheet columns — headers, rows and quick-add rows all come from this. */
const SHEET_COLUMNS = [
  { key: 'name', label: 'Name', input: 'text', quickAdd: true, className: 'font-medium text-tone-800' },
  { key: 'email', label: 'Email', input: 'email', quickAdd: true },
  { key: 'phone', label: 'Phone', input: 'text', quickAdd: true },
  { key: 'group', label: 'Group', input: 'text' },
  { key: 'invitation_via', label: 'Invitation Via', input: 'select', options: [['whatsapp', 'WhatsApp'], ['email', 'Email']], fallback: 'whatsapp' },
  { key: 'plus_ones_allowed', label: 'Extra Plus Ones', input: 'number', fallback: 0, className: 'font-mono' },
  { key: 'unique_code', label: 'RSVP Code', render: (g) => <span className="font-mono text-xs text-tone-600">{g.unique_code || '—'}</span> },
  { key: 'invite', label: 'Invite', render: (g) => <span className="whitespace-nowrap text-xs text-tone-600">{isInviteSent(g) ? 'Sent' : 'Not sent'}</span> },
  { key: 'rsvp_status', label: 'RSVP Status', render: (g, p) => <RsvpStatusSelect guest={g} onUpdateGuest={p.onUpdateGuest} /> },
  { key: 'rsvp_message', label: 'Message', input: 'text' },
  { key: 'dietary_notes', label: 'Dietary', input: 'text' },
];

const columnLetter = (i) => String.fromCharCode(65 + i);

function SheetCell({ column, guest, cellStatus, onSave, props }) {
  if (column.render) return <td className="px-3 py-2 border-r border-tone-200">{column.render(guest, props)}</td>;
  const state = cellStatus[`${guest.id}:${column.key}`];
  const value = guest[column.key] ?? column.fallback ?? '';
  const common = {
    'aria-label': `${column.label} for ${guest.name}`,
    className: `${cellInput} ${column.className || ''} ${state === 'error' ? 'ring-2 ring-inset ring-red-300' : ''}`,
  };
  return (
    <td className="p-0 border-r border-tone-200 relative">
      {column.input === 'select' ? (
        <select {...common} value={value} onChange={(e) => onSave(guest, column.key, e.target.value)} className={`${common.className} appearance-none`}>
          {column.options.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      ) : (
        <input
          {...common}
          type={column.input}
          min={column.input === 'number' ? 0 : undefined}
          defaultValue={value}
          placeholder={column.label}
          onBlur={(e) => onSave(guest, column.key, e.target.value)}
        />
      )}
      <CellStatus state={state} />
    </td>
  );
}

function SpreadsheetView({ props, cellStatus, saveCell }) {
  const { guests, selectedIds, onToggleSelect, onInlineCreate, duplicateIds } = props;
  const headCell = 'px-3 py-3 text-left font-mono font-semibold text-tone-600 border-r border-tone-200 bg-tone-100 whitespace-nowrap';
  return (
    <table className="w-full text-sm border-collapse">
      <thead className="sticky top-0 bg-tone-50 z-10">
        <tr>
          <th scope="col" className="px-2 py-3 w-10 border-r border-tone-200 bg-tone-100"><span className="sr-only">Select</span></th>
          <th scope="col" className="px-2 py-3 w-12 text-center font-mono text-tone-500 border-r border-tone-200 bg-tone-100">#</th>
          {SHEET_COLUMNS.map((c, i) => <th key={c.key} scope="col" className={headCell}>{columnLetter(i)} - {labelCase(c.label)}</th>)}
        </tr>
      </thead>
      <tbody className="divide-y divide-tone-200">
        {guests.map((guest, index) => (
          <tr key={guest.id} className={`hover:bg-accent/5 ${selectedIds.includes(guest.id) ? 'bg-accent/10' : ''}`}>
            <td className="px-2 py-2 text-center border-r border-tone-200">
              <input type="checkbox" aria-label={`Select ${guest.name}`} className="w-3.5 h-3.5 rounded border-tone-300 text-accent focus:ring-accent" checked={selectedIds.includes(guest.id)} onChange={() => onToggleSelect(guest.id)} />
            </td>
            <td className="px-2 py-2 text-center text-tone-500 bg-tone-50 border-r border-tone-200 select-none relative">
              {index + 1}
              {duplicateIds?.has(guest.id) && <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-amber-500" title="May be listed twice" />}
            </td>
            {SHEET_COLUMNS.map((c) => <SheetCell key={c.key} column={c} guest={guest} cellStatus={cellStatus} onSave={saveCell} props={props} />)}
          </tr>
        ))}

        {/* Empty rows for quick adding (not offered once the guest limit is reached) */}
        {onInlineCreate && [...Array(5)].map((_, index) => (
          <tr key={`empty-${index}`} className="hover:bg-green-50/30">
            <td className="border-r border-tone-200 bg-tone-50" />
            <td className="px-2 py-2 text-center text-tone-400 bg-tone-50 border-r border-tone-200 select-none text-xs italic">New</td>
            {SHEET_COLUMNS.map((c) => (c.quickAdd ? (
              <td key={c.key} className="p-0 border-r border-tone-200">
                <input
                  type={c.input}
                  aria-label={`New guest ${c.label.toLowerCase()}`}
                  onBlur={(e) => {
                    if (e.target.value.trim()) {
                      onInlineCreate(index, c.key, e.target.value);
                      e.target.value = '';
                    }
                  }}
                  className={`${cellInput} placeholder-tone-400`}
                  placeholder={c.key === 'name' ? '+ Add name…' : `${c.label}…`}
                />
              </td>
            ) : <td key={c.key} className="border-r border-tone-200 bg-tone-50/50" />))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * The guests: a list to pick from (one or several; their actions are on the
 * floating bar), or a spreadsheet to type in. The spreadsheet scrolls inside
 * its own frame.
 */
export default function GuestList(props) {
  const { loading, guests, viewMode, searchQuery, selectedIds, onToggleSelect, duplicateIds, onAdd, onInlineSave } = props;
  const [cellStatus, saveCell] = useCellStatus(onInlineSave);

  if (loading) return <EmptyState loading rows={8} />;
  if (!guests.length) return <EmptyState icon={Users} message="No guests match these filters" searchQuery={searchQuery} action={onAdd && { label: 'Add a guest', onClick: onAdd }} />;
  if (viewMode === 'spreadsheet') {
    return (
      <EditableFieldset>
        <div className="overflow-x-auto rounded-xl border border-tone-200">
          <SpreadsheetView props={props} cellStatus={cellStatus} saveCell={saveCell} />
        </div>
      </EditableFieldset>
    );
  }
  return (
    <ul className="divide-y divide-tone-100">
      {guests.map((guest) => {
        const status = rsvpStatus(guest.rsvp_status);
        const plusOnes = guest.plus_ones?.map((po) => po.name).join(', ');
        return (
          <PickRow
            key={guest.id}
            title={guest.name}
            picked={selectedIds.includes(guest.id)}
            onPick={() => onToggleSelect(guest.id)}
            leading={<PickMark picked={selectedIds.includes(guest.id)} className="mt-0.5" />}
            trailing={<Badge tone={RSVP_TONES[guest.rsvp_status] || 'wait'}>{status.label}</Badge>}
          >
            <div className="grid gap-x-6 text-sm text-tone-500 @2xl:grid-cols-2">
              <p>
                {[
                  guest.group && labelCase(guest.group),
                  guest.parent_guest_id && `Plus-one${guest.parent_guest ? ` of ${guest.parent_guest.name}` : ''}`,
                  plusOnes && `With ${plusOnes}`,
                ].filter(Boolean).join(' · ') || 'No group'}
              </p>
              <p className="[overflow-wrap:anywhere]">{[guest.phone, guest.email].filter(Boolean).join(' · ') || 'No contact details'}</p>
              <p className="@2xl:col-span-2">
                Code {guest.unique_code || '—'} · Invitation {isInviteSent(guest) ? 'sent' : 'not sent'}
                {guest.asked_for_reminder && ' · Asked for a reminder'}
                {duplicateIds?.has(guest.id) && <span className="font-medium text-amber-700"> · May be listed twice</span>}
              </p>
            </div>
          </PickRow>
        );
      })}
    </ul>
  );
}
