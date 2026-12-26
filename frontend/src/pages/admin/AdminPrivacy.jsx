import { useState } from 'react';
import { CalendarClock, Download, FileX, Plus, ShieldCheck, Trash2, UserX, X } from 'lucide-react';
import { saveAs } from 'file-saver';
import { Badge, Button, notifyError } from '@okjt/ui';
import {
  AdminInput, AdminModal, AdminPageHero, AdminSummaryCards, AdminTextarea, EmptyState, QueryError,
  useAdminAction, useRowSelection,
} from '@okjt/dashboard';
import Page, { Block, PickRow } from '../../components/admin/Page';
import { usePrivacy } from '../../hooks/useApiHooks';
import { guestService, privacyService } from '../../services/api';

const longDate = (d) => (d ? new Date(`${d.slice(0, 10)}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : null);
const formatSize = (bytes) => (!bytes ? '0 KB' : bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const STATUS = {
  received: { label: 'Waiting', tone: 'wait' },
  done: { label: 'Deleted', tone: 'ok' },
  declined: { label: 'Declined', tone: 'neutral' },
};

/**
 * Privacy (plan §4.11), for the wedding's owners: when guests' details and
 * the financial records will be cleared and what stays, keeping a copy
 * first, deleting uploaded bills and receipts while keeping what was read
 * from them, and requests from people to delete their details.
 */
export default function AdminPrivacy() {
  const { data, isLoading, isError, error, refetch } = usePrivacy();
  const [view, setView] = useState('cleared');
  const [recording, setRecording] = useState(false);
  const [declining, setDeclining] = useState(null);

  const invalidate = [['privacy'], ['documents']];
  const deleteFiles = useAdminAction(() => privacyService.deleteDocumentFiles(), {
    role: 'owner', key: () => 'files', invalidate,
    confirm: 'Delete the uploaded files? What Naoa read from them (bills, payments, schedules) stays on your budget. This can’t be undone.',
    success: (res) => res?.data?.message || 'Files deleted', error: 'Could not delete the files.',
  });
  const erase = useAdminAction((id) => privacyService.completeErasureRequest(id, { action: 'erase' }), {
    role: 'owner', invalidate: [['privacy'], ['guests']],
    confirm: 'Delete this person’s details now? Their name, contact details, messages and travel details go; this can’t be undone.',
    success: 'Their details were deleted', error: 'Could not delete their details.',
  });
  const decline = useAdminAction((id, outcome) => privacyService.completeErasureRequest(id, { action: 'decline', outcome }), {
    role: 'owner', key: () => 'decline', invalidate, success: 'Request declined', error: 'Could not decline the request.', rethrow: true,
  });
  const record = useAdminAction((values) => privacyService.addErasureRequest(values), {
    role: 'owner', key: () => 'record', invalidate, success: 'Request recorded', error: 'Could not record the request.', rethrow: true,
  });

  const pick = useRowSelection(view === 'requests' ? data?.erasure_requests || [] : [], (r) => ({
    label: r.name,
    actions: r.status === 'received' ? [
      { id: 'erase', label: 'Delete their details', icon: Trash2, variant: 'danger', action: erase, args: [r.id] },
      { id: 'decline', label: 'Decline', icon: X, onClick: () => setDeclining(r) },
    ] : [],
  }));

  if (isLoading) return <EmptyState loading />;
  if (isError && !data) return <div className="pt-8"><QueryError what="privacy settings" error={error} onRetry={refetch} /></div>;

  const waiting = data.erasure_requests.filter((r) => r.status === 'received');
  const downloadGuests = async () => {
    try {
      const res = await guestService.export();
      saveAs(res.data, 'guest-list.xlsx');
    } catch (err) {
      notifyError(err, 'Download failed');
    }
  };
  const cards = [
    { label: data.guest_data_purged_at ? 'Guest details cleared' : 'Guest details cleared on', value: data.guest_data_purged_at ? longDate(data.guest_data_purged_at) : (longDate(data.guest_data_deleted_on) || 'No date yet'), icon: CalendarClock, color: '#A67B5B', hint: data.last_event ? `${data.guest_days} days after the last event` : 'Set your event dates' },
    { label: 'Payments and bookings kept until', value: longDate(data.financial_records_deleted_on) || 'No date yet', icon: ShieldCheck, color: '#8B9A7D', hint: `${data.financial_years} years, for tax and disputes` },
    { label: 'Requests to delete', value: waiting.length, icon: UserX, color: '#D4A59A', hint: waiting.length ? 'Waiting for you' : '', onClick: () => setView('requests'), active: view === 'requests' },
  ];

  return (
    <Page
      selection={pick.selection}
      card={{
        description: view === 'requests'
          ? `Guests can ask from your website’s privacy page. You have ${data.erasure_days} days to deal with each one; if you don’t, Naoa deletes their details automatically.`
          : view === 'files' ? 'Invoices, contracts and receipts often name other people. Once you’ve checked them, you can delete the files: what Naoa read from them stays on your budget.' : undefined,
      }}
      actions={[
        { id: 'download-guests', label: 'Download the guest list', icon: Download, readOnly: true, hidden: view !== 'cleared' || !!data.guest_data_purged_at, onClick: downloadGuests },
        { id: 'delete-files', label: 'Delete the checked files', icon: FileX, variant: 'danger', action: deleteFiles, hidden: view !== 'files' || !data.documents.deletable },
        { id: 'record', label: 'Record a request', icon: Plus, variant: 'secondary', hidden: view !== 'requests', onClick: () => setRecording(true) },
      ]}
      panel={{
        id: 'privacy', title: 'Privacy', icon: ShieldCheck, activeId: view, onChange: setView,
        items: [
          { id: 'cleared', label: 'What’s cleared, and when', icon: CalendarClock },
          { id: 'files', label: 'Uploaded bills and receipts', icon: FileX, count: data.documents.with_files || undefined },
          { id: 'requests', label: 'Requests to delete', icon: UserX, count: waiting.length || undefined },
        ],
      }}
      hero={(
        <AdminPageHero
          title="Privacy"
          description="Naoa keeps your guests’ details only as long as you need them."
          breadcrumb="Privacy"
        />
      )}
      summary={<AdminSummaryCards cards={cards} columns={3} />}
    >
      {view === 'cleared' && (
        <>
          <Block>
            {data.guest_data_purged_at ? (
              <p className="text-sm text-body">Your guests’ personal details were cleared on {longDate(data.guest_data_purged_at)}. Your budget, payments, bookings and plan are still here, without their details.</p>
            ) : (
              <p className="text-sm text-body">
                {data.guest_data_deleted_on
                  ? <>On <span className="font-semibold">{longDate(data.guest_data_deleted_on)}</span> ({data.guest_days} days after your last event, {longDate(data.last_event)}), Naoa clears your guests’ personal details. You’ll get an email two weeks before.</>
                  : <>Naoa clears your guests’ personal details {data.guest_days} days after your last event. Add your event dates to see when.</>}
              </p>
            )}
          </Block>
          <Block title="Cleared">
            <ul className="list-disc space-y-0.5 pl-5 text-sm text-body">
              <li>Guests’ names, phone numbers and emails</li>
              <li>RSVP messages and dietary notes</li>
              <li>Travel details and uploaded tickets</li>
              <li>Locations shared on the day</li>
              <li>Guestbook messages and contact-form enquiries</li>
            </ul>
          </Block>
          <Block title="Kept">
            <ul className="list-disc space-y-0.5 pl-5 text-sm text-body">
              <li>Your budget, payments and bookings (until {longDate(data.financial_records_deleted_on) || `${data.financial_years} years after the last event`})</li>
              <li>Seating, rooms and the run-sheet, without guests’ names</li>
              <li>Your wedding website and photos</li>
            </ul>
          </Block>
        </>
      )}

      {view === 'files' && (
        <p className="text-sm text-body">
          {data.documents.with_files
            ? `${data.documents.with_files} ${data.documents.with_files === 1 ? 'file' : 'files'} kept (${formatSize(data.documents.size)}); ${data.documents.deletable} checked and ready to delete.`
            : 'No uploaded files are kept.'}
        </p>
      )}

      {view === 'requests' && (data.erasure_requests.length === 0 ? (
        <EmptyState icon={UserX} message="No requests." />
      ) : (
        <ul className="divide-y divide-tone-100">
          {data.erasure_requests.map((r) => (
            <PickRow
              key={r.id}
              title={r.name}
              picked={pick.table.selectedId === r.id}
              onPick={r.status === 'received' ? () => pick.table.onSelect(pick.table.selectedId === r.id ? null : r.id) : undefined}
              trailing={<Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>}
            >
              <p className="text-sm text-tone-500">
                {[r.email, r.phone].filter(Boolean).join(' · ')}
                {r.guest ? ` · matched to guest “${r.guest.name}”` : ' · no guest matched'}
              </p>
              {r.details && <p className="mt-1 text-sm text-body">“{r.details}”</p>}
              <p className="mt-1 text-xs text-tone-500">
                {r.status === 'received' ? `Deal with it by ${longDate(r.due_at)}` : `${STATUS[r.status].label} ${longDate(r.completed_at)}${r.outcome ? `: ${r.outcome}` : ''}`}
              </p>
            </PickRow>
          ))}
        </ul>
      ))}

      <RecordModal open={recording} onClose={() => setRecording(false)} onSave={(values) => record.run(values)} />
      <DeclineModal request={declining} onClose={() => setDeclining(null)} onSave={(outcome) => decline.run(declining.id, outcome)} />
    </Page>
  );
}

/** A request the couple received another way (a call, a message). */
function RecordModal({ open, onClose, onSave }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', details: '' });
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({ name: form.name, email: form.email || null, phone: form.phone || null, details: form.details || null });
      setForm({ name: '', email: '', phone: '', details: '' });
      onClose();
    } catch {
      // The action showed the error; keep the form.
    }
    setSaving(false);
  };
  return (
    <AdminModal isOpen={open} onClose={onClose} title="Record a request to delete">
      <form onSubmit={submit} className="space-y-4">
        <AdminInput label="Their name" required value={form.name} onChange={set('name')} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <AdminInput label="Email" type="email" value={form.email} onChange={set('email')} />
          <AdminInput label="Phone" type="tel" value={form.phone} onChange={set('phone')} />
        </div>
        <AdminTextarea label="How they asked, and anything else" rows={2} value={form.details} onChange={set('details')} />
        <Button edit type="submit" variant="secondary" fullWidth loading={saving} icon={Plus}>Record the request</Button>
      </form>
    </AdminModal>
  );
}

/** Declining needs a reason the person can be given (e.g. "we hold nothing about you"). */
function DeclineModal({ request, onClose, onSave }) {
  const [outcome, setOutcome] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(outcome);
      setOutcome('');
      onClose();
    } catch {
      // The action showed the error; keep the form.
    }
    setSaving(false);
  };
  return (
    <AdminModal isOpen={!!request} onClose={onClose} title={request ? `Decline ${request.name}’s request` : 'Decline'}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-tone-500">Only decline when you can’t act on it, for example when you hold nothing about them. Say why; they can be told.</p>
        <AdminTextarea label="Reason" required rows={3} value={outcome} onChange={(e) => setOutcome(e.target.value)} />
        <Button edit type="submit" variant="secondary" fullWidth loading={saving}>Decline the request</Button>
      </form>
    </AdminModal>
  );
}
