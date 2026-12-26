import { useMemo, useState } from 'react';
import { Music, Check, Clock, RefreshCw, Trash2, ListChecks } from 'lucide-react';
import { useSongRequests } from '../../hooks/useApiHooks';
import { songRequestService } from '../../services/api';
import { Badge } from '@okjt/ui';
import { AdminPageHero, AdminSummaryCards, EmptyState, useSearch, useFilteredItems, useBulkAdminAction } from '@okjt/dashboard';
import Page, { PickList } from '../../components/admin/Page';
import usePicks from '../../hooks/usePicks';
import usePolling from '../../hooks/usePolling';

export default function AdminSongRequests() {
  const { data, isLoading: loading, refetch } = useSongRequests();
  const songs = useMemo(() => data?.songs || [], [data]);
  const stats = data?.stats || { total: 0, played: 0, pending: 0 };
  const { searchQuery } = useSearch();
  const [filter, setFilter] = useState('all');
  const [viewMode, setViewMode] = useState('list');
  const searchFilteredSongs = useFilteredItems(songs, searchQuery, (song, searchLower) =>
    (song.song_title && song.song_title.toLowerCase().includes(searchLower)) ||
    (song.artist && song.artist.toLowerCase().includes(searchLower)) ||
    (song.guest_name && song.guest_name.toLowerCase().includes(searchLower))
  );

  const filteredSongs = searchFilteredSongs.filter(song =>
    filter === 'all' ? true : (filter === 'played' ? song.is_played : !song.is_played)
  );

  usePolling(refetch, 30000);


  const afterChange = () => { picks.clear(); refetch(); };
  const after = { onSuccess: afterChange, onError: () => refetch() };
  const markPlayed = useBulkAdminAction((id) => songRequestService.setPlayed(id, true), after);
  const markPending = useBulkAdminAction((id) => songRequestService.setPlayed(id, false), after);
  const remove = useBulkAdminAction((id) => songRequestService.delete(id), {
    confirm: (ids) => (ids.length === 1 ? 'Remove this request?' : `Remove ${ids.length} selected requests?`),
    ...after,
  });
  const picks = usePicks(filteredSongs, (chosen, ids) => {
    const allPlayed = chosen.every((song) => song.is_played);
    return {
      label: chosen.length === 1 ? chosen[0].song_title : `${chosen.length} songs`,
      actions: [
        { id: 'mark-played', label: allPlayed ? 'Mark as not played' : 'Mark as played', icon: allPlayed ? Clock : Check, variant: 'secondary', action: allPlayed ? markPending : markPlayed, args: [ids] },
        { id: 'delete', label: 'Remove', icon: Trash2, variant: 'danger', action: remove, args: [ids] },
      ],
    };
  });

  const cards = [
    { label: 'Total requests', value: stats.total, icon: Music },
    { label: 'Pending', value: stats.pending, icon: Clock },
    { label: 'Played', value: stats.played, icon: Check },
  ];

  return (
    <Page
        selection={picks.selection}
        actions={[
          { id: 'select-all', label: 'Select all', icon: ListChecks, onClick: () => picks.set(filteredSongs.map((song) => song.id)), hidden: filteredSongs.length === 0 },
          { id: 'refresh', readOnly: true, label: 'Refresh', icon: RefreshCw, onClick: () => refetch(), disabled: loading },
        ]}
        hero={
          <AdminPageHero
            title="Song Requests"
            description="What your guests want to hear"
            breadcrumb="Songs"
          />
        }
        summary={<AdminSummaryCards cards={cards} />}
        search="Search songs…"
        filters={{ view: { options: ['list', 'grid'], value: viewMode, onChange: setViewMode } }}
        panel={{
          id: 'songs',
          title: 'Requests',
          icon: Music,
          subtitle: 'Checked for new requests every 30 seconds',
          items: [
            { id: 'all', label: 'All requests', icon: Music, count: songs.length },
            { id: 'pending', label: 'Not played yet', icon: Clock, count: songs.filter(song => !song.is_played).length },
            { id: 'played', label: 'Played', icon: Check, count: songs.filter(song => song.is_played).length },
          ],
          activeId: filter,
          onChange: setFilter,
        }}
      >
        {loading && songs.length === 0 ? (
          <EmptyState loading />
        ) : filteredSongs.length === 0 ? (
          <EmptyState icon={Music} message="No song requests yet" searchQuery={searchQuery} />
        ) : (
          <PickList
            rows={filteredSongs}
            picks={picks}
            grid={viewMode === 'grid'}
            describe={(song) => ({
              title: song.song_title,
              trailing: <Badge tone={song.is_played ? 'ok' : 'wait'}>{song.is_played ? 'Played' : 'Pending'}</Badge>,
              children: (
                <>
                  <p className="text-sm text-tone-600">
                    {song.artist}
                    {song.song_data?.preview_url && <> · <a href={song.song_data.preview_url} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">Listen</a></>}
                  </p>
                  <p className="mt-1 text-xs text-tone-500">Asked for by {song.guest_name} · {song.requested_at}</p>
                </>
              ),
            })}
          />
        )}
    </Page>
  );
}
