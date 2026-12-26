import { useMemo, useState } from 'react';
import { MessageSquare, Clock, RefreshCw, Trash2 } from 'lucide-react';
import { useGuestbook } from '../../hooks/useApiHooks';
import { guestbookService } from '../../services/api';
import { EmptyState, AdminPageHero, useSearch, useFilteredItems, useBulkAdminAction } from '@okjt/dashboard';
import Page, { PickList } from '../../components/admin/Page';
import usePicks from '../../hooks/usePicks';

const DAY = 24 * 60 * 60 * 1000;
const PERIODS = [
  { id: 'all', label: 'All messages', icon: MessageSquare },
  { id: 'week', label: 'This week', icon: Clock, days: 7 },
  { id: 'month', label: 'This month', icon: Clock, days: 30 },
  { id: 'older', label: 'Older', icon: Clock },
];

function inPeriod(entry, period) {
  if (period === 'all') return true;
  const age = Date.now() - new Date(entry.created_at).getTime();
  if (period === 'older') return age > 30 * DAY;
  return age <= PERIODS.find((p) => p.id === period).days * DAY;
}

export default function AdminGuestbook() {
  const { data, isLoading: loading, refetch } = useGuestbook();
  const entries = useMemo(() => data?.entries || [], [data]);
  const { searchQuery } = useSearch();

  const [viewMode, setViewMode] = useState('list');
  const [period, setPeriod] = useState('all');
  const filteredEntries = useFilteredItems(entries, searchQuery, (entry, searchLower) =>
    (entry.guest_name || '').toLowerCase().includes(searchLower) ||
    (entry.message || '').toLowerCase().includes(searchLower)
  ).filter((entry) => inPeriod(entry, period));

  const bulkDelete = useBulkAdminAction((id) => guestbookService.delete(id), {
    confirm: (ids) => (ids.length === 1 ? 'Delete this message?' : `Delete ${ids.length} selected messages?`),
    success: (count) => (count === 1 ? 'Message deleted' : `${count} messages deleted`),
    onSuccess: () => { picks.clear(); refetch(); },
  });
  const picks = usePicks(filteredEntries, (chosen, ids) => ({
    label: chosen.length === 1 ? chosen[0].guest_name : `${chosen.length} messages`,
    actions: [{ id: 'delete', label: 'Delete', icon: Trash2, variant: 'danger', action: bulkDelete, args: [ids] }],
  }));

  return (
    <Page
        selection={picks.selection}
        actions={[
          {
            id: 'refresh', readOnly: true,
            label: 'Refresh',
            icon: RefreshCw,
            onClick: () => refetch(),
            disabled: loading,
          },
        ]}
        hero={
          <AdminPageHero
            title="Guestbook Messages"
            description={`${entries.length} messages received`}
            breadcrumb="Guestbook"
          />
        }
        search="Search messages…"
        filters={{ view: { options: ['list', 'grid'], value: viewMode, onChange: setViewMode } }}
        panel={{
          id: 'guestbook',
          title: 'Messages',
          icon: MessageSquare,
          subtitle: 'Shown on the website as soon as guests send them',
          items: PERIODS.map(({ days: _days, ...p }) => ({ ...p, count: entries.filter((entry) => inPeriod(entry, p.id)).length })),
          activeId: period,
          onChange: setPeriod,
        }}
      >
        {loading && entries.length === 0 ? (
          <EmptyState loading />
        ) : filteredEntries.length === 0 ? (
          <EmptyState icon={MessageSquare} message="No messages yet" searchQuery={searchQuery} />
        ) : (
          <PickList
            rows={filteredEntries}
            picks={picks}
            grid={viewMode === 'grid'}
            describe={(entry) => ({
              title: entry.guest_name,
              children: (
                <>
                  <p className="mt-1 leading-relaxed text-body">“{entry.message}”</p>
                  <p className="mt-1 text-xs text-tone-500">{entry.time_ago}</p>
                </>
              ),
            })}
          />
        )}
    </Page>
  );
}
