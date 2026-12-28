import { useMemo, useState } from 'react';
import { Mail, Clock, Send, CheckCircle, ListChecks, RefreshCw, Trash2, Users, Briefcase, HelpCircle } from 'lucide-react';
import { useEnquiries } from '../../hooks/useApiHooks';
import { enquiryService } from '../../services/api';
import { Badge, Button } from '@okjt/ui';
import { AdminPageHero, AdminModal, AdminTextarea, EmptyState, useSearch, useFilteredItems, useAdminAction, useBulkAdminAction } from '@okjt/dashboard';
import Page, { PickList } from '../../components/admin/Page';
import usePicks from '../../hooks/usePicks';
import { formatDay } from '@okjt/ui/helpers';

// One list of views: by reply status, then by who sent it.
const VIEWS = [
  { id: 'all', label: 'All enquiries', icon: Mail },
  { id: 'pending', label: 'Awaiting reply', group: 'Status', icon: Clock },
  { id: 'replied', label: 'Replied', group: 'Status', icon: CheckCircle },
  { id: 'guest', label: 'Guests', group: 'From', icon: Users },
  { id: 'vendor', label: 'Vendors', group: 'From', icon: Briefcase },
  { id: 'other', label: 'Other', group: 'From', icon: HelpCircle },
];

const TYPES = { guest: 'Guest', vendor: 'Vendor', other: 'Other' };

function matchesView(enq, view) {
  if (view === 'pending') return enq.status !== 'replied';
  if (view === 'replied') return enq.status === 'replied';
  if (view === 'guest' || view === 'vendor') return (enq.type || 'guest') === view;
  if (view === 'other') return !['guest', 'vendor'].includes(enq.type || 'guest');
  return true;
}

export default function AdminEnquiries() {
  const { data, isLoading: loading, refetch } = useEnquiries();
  const enquiries = useMemo(() => data?.data || [], [data]);
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [replyMessage, setReplyMessage] = useState('');
  const [showReplyModal, setShowReplyModal] = useState(false);
  const [view, setView] = useState('all');
  const [viewMode, setViewMode] = useState('list');
  const { searchQuery } = useSearch();

  const filteredEnquiries = useFilteredItems(enquiries, searchQuery, (enq, searchLower) => {
    const matchesSearch = (enq.name || '').toLowerCase().includes(searchLower) || 
           (enq.email || '').toLowerCase().includes(searchLower) ||
           (enq.subject || '').toLowerCase().includes(searchLower) ||
           (enq.message || '').toLowerCase().includes(searchLower);
    return matchesSearch;
  }).filter((enq) => matchesView(enq, view));

  const bulkDelete = useBulkAdminAction((id) => enquiryService.delete(id), {
    confirm: (ids) => (ids.length === 1 ? 'Delete this enquiry?' : `Delete ${ids.length} selected enquiries?`),
    error: 'Failed to delete',
    onSuccess: () => { picks.clear(); refetch(); },
  });
  const picks = usePicks(filteredEnquiries, (chosen, ids) => ({
    label: chosen.length === 1 ? chosen[0].name : `${chosen.length} enquiries`,
    actions: [
      {
        id: 'reply', label: 'Reply', icon: Send, variant: 'secondary', hidden: chosen.length !== 1 || chosen[0].status === 'replied',
        onClick: () => { setSelectedEnquiry(chosen[0]); setShowReplyModal(true); },
      },
      { id: 'delete', label: 'Delete', icon: Trash2, variant: 'danger', action: bulkDelete, args: [ids] },
    ],
  }));

  const sendReply = useAdminAction((id, message) => enquiryService.reply(id, message), {
    error: 'Failed to send reply. Please try again.',
    onSuccess: () => {
      setShowReplyModal(false);
      setReplyMessage('');
      picks.clear();
      refetch();
    },
  });
  const handleReply = (e) => {
    e.preventDefault();
    if (!replyMessage.trim()) return;
    sendReply.run(selectedEnquiry.id, replyMessage);
  };

  return (
    <Page
        selection={picks.selection}
        actions={[
          { id: 'select-all', label: 'Select all', icon: ListChecks, onClick: () => picks.set(filteredEnquiries.map((enq) => enq.id)), hidden: filteredEnquiries.length === 0 },
          { id: 'refresh', readOnly: true, label: 'Refresh', icon: RefreshCw, onClick: () => refetch(), disabled: loading },
        ]}
        hero={
          <AdminPageHero
            title="Enquiries"
            description={`${enquiries.length} enquiries received`}
            breadcrumb="Enquiries"
          />
        }
        search="Search enquiries…"
        filters={{ view: { options: ['list', 'grid'], value: viewMode, onChange: setViewMode } }}
        panel={{
          id: 'enquiries',
          title: 'Enquiries',
          icon: Mail,
          subtitle: 'From the contact form on your website',
          items: VIEWS.map((v) => ({ ...v, count: enquiries.filter((enq) => matchesView(enq, v.id)).length })),
          activeId: view,
          onChange: setView,
        }}
      >
        {loading && enquiries.length === 0 ? (
          <EmptyState loading />
        ) : filteredEnquiries.length === 0 ? (
          <EmptyState icon={Mail} message="No enquiries yet" searchQuery={searchQuery} />
        ) : (
          <PickList
            rows={filteredEnquiries}
            picks={picks}
            grid={viewMode === 'grid'}
            describe={(enq) => ({
              title: enq.subject || 'No subject',
              trailing: <Badge tone={enq.status === 'replied' ? 'ok' : 'wait'}>{enq.status === 'replied' ? 'Replied' : 'Pending'}</Badge>,
              children: (
                <>
                  <p className="text-sm text-tone-500 [overflow-wrap:anywhere]">
                    {[enq.name, enq.email, TYPES[enq.type || 'guest'] || enq.type, formatDay(enq.created_at)].filter(Boolean).join(' · ')}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-body">{enq.message}</p>
                  {enq.reply_message && (
                    <div className="mt-3 border-l-2 border-positive pl-3 text-sm">
                      <p className="font-semibold text-ink">Your reply</p>
                      <p className="whitespace-pre-wrap text-tone-600">{enq.reply_message}</p>
                    </div>
                  )}
                </>
              ),
            })}
          />
        )}

        {/* Reply Modal */}
        <AdminModal isOpen={showReplyModal} onClose={() => setShowReplyModal(false)} title="Reply to Enquiry" size="lg">
          {selectedEnquiry && (
            <>
              <p className="text-sm text-tone-500">To {selectedEnquiry.name} ({selectedEnquiry.email})</p>
              <blockquote className="my-4 max-h-32 overflow-y-auto border-l-2 border-accent pl-3 text-sm text-body">{selectedEnquiry.message}</blockquote>

              <form onSubmit={handleReply} className="space-y-4">
                <AdminTextarea label="Your reply" required rows={6} value={replyMessage} onChange={(e) => setReplyMessage(e.target.value)} />
                <p className="text-xs text-tone-500">It goes straight to their email address.</p>

                <div className="flex gap-3 pt-2">
                  <Button onClick={() => setShowReplyModal(false)} className="flex-1">
                    Cancel
                  </Button>
                  <Button edit
                    type="submit"
                    variant="secondary"
                    icon={Send}
                    loading={sendReply.isPending(selectedEnquiry.id)}
                    disabled={!replyMessage.trim()}
                    className="flex-[2]"
                  >
                    Send Reply
                  </Button>
                </div>
              </form>
            </>
          )}
        </AdminModal>
    </Page>
  );
}
