import { useEffect, useMemo, useState } from 'react';
import { Music, ListMusic, Check, Clock, RefreshCw, Trash2, ListChecks, Plus, ArrowUp, ArrowDown, ArrowUpToLine, Eye, EyeOff, History, Play } from 'lucide-react';
import { usePlaylist, useSongRequests } from '../../hooks/useApiHooks';
import { songTime } from '../../utils/songTimes';
import { contentService, playlistService, songRequestService } from '../../services/api';
import { useContent } from '../../context/ContentContext';
import { Badge } from '@okjt/ui';
import { AdminPageHero, AdminSummaryCards, EmptyState, useSearch, useFilteredItems, useAdminAction, useBulkAdminAction } from '@okjt/dashboard';
import Page, { PickList, PickMark } from '../../components/admin/Page';
import AddSongDialog from '../../components/admin/AddSongDialog';
import usePicks from '../../hooks/usePicks';
import useSongLog from '../../hooks/useSongLog';
import usePolling from '../../hooks/usePolling';

const NONE = [];
const countSongs = (n) => `${n} ${n === 1 ? 'song' : 'songs'}`;

/** What happened to the songs someone added: some may have been there already. */
const addedMessage = ({ data }) => {
  if (data.full) return `${countSongs(data.added)} added. Your playlist is now full.`;
  if (!data.added) return data.already === 1 ? 'That song is already on your playlist' : 'Those songs are already on your playlist';
  return data.already ? `${countSongs(data.added)} added, ${data.already} already there` : `${countSongs(data.added)} added to your playlist`;
};

/** What guests ask for, and the playlist the couple makes from it and their own picks. */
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

  const { data: playlist = NONE, isLoading: playlistLoading, refetch: refetchPlaylist } = usePlaylist();
  const { contents, isVisible, updateLocalContent } = useContent();
  const log = useSongLog(searchQuery, refetch);
  const onPlaylist = filter === 'playlist';
  const onLog = filter === 'log';
  const shown = isVisible('playlist');
  const [ordered, setOrdered] = useState(NONE);
  const [adding, setAdding] = useState(false);
  // Moving a song shows at once; the server's list replaces this one.
  useEffect(() => { setOrdered(playlist); }, [playlist]);
  const numbered = useMemo(() => ordered.map((song, index) => ({ ...song, number: index + 1 })), [ordered]);
  const playlistRows = useFilteredItems(numbered, searchQuery, (song, searchLower) => `${song.title} ${song.artist} ${song.asked_by || ''}`.toLowerCase().includes(searchLower));
  // The latest play of each, from the log (which is the latest first).
  const playedAt = useMemo(() => new Map([...log.songs].reverse().map((song) => [song.playlist_song_id, song.played_at])), [log.songs]);
  const taken = useMemo(() => new Set(playlist.map((song) => song.song_request_id)), [playlist]);

  const addSong = useAdminAction((song) => playlistService.add(song), { key: () => 'add', success: addedMessage, onSuccess: () => refetchPlaylist() });
  const addRequests = useAdminAction((ids) => playlistService.addRequests(ids), {
    key: () => 'add-requests', success: addedMessage, onSuccess: () => { picks.clear(); refetchPlaylist(); },
  });
  const saveOrder = useAdminAction((ids) => playlistService.reorder(ids), { key: () => 'order', error: 'The new order wasn’t saved', onError: () => { setOrdered(playlist); refetchPlaylist(); }, onSuccess: () => refetchPlaylist() });
  const move = (id, to) => {
    const rest = ordered.filter((song) => song.id !== id);
    rest.splice(to, 0, ordered.find((song) => song.id === id));
    setOrdered(rest);
    saveOrder.run(rest.map((song) => song.id));
  };
  const removeSongs = useBulkAdminAction((id) => playlistService.remove(id), {
    confirm: (ids) => (ids.length === 1 ? 'Take this song off your playlist?' : `Take ${ids.length} songs off your playlist?`),
    success: (count) => `${countSongs(count)} taken off`,
    onSuccess: () => { playlistPicks.clear(); refetchPlaylist(); },
    onError: () => refetchPlaylist(),
  });
  const showToGuests = useAdminAction((visible) => contentService.update('playlist', { is_visible: visible, content: contents.playlist?.content || {} }), {
    key: () => 'show',
    success: (_, visible) => (visible ? 'Guests can see your playlist now' : 'Hidden from guests'),
    onSuccess: (_, visible) => updateLocalContent('playlist', { is_visible: visible }),
  });
  const playlistPicks = usePicks(playlistRows, (chosen, ids) => {
    const one = chosen.length === 1 ? chosen[0] : null;
    const fixed = !one || Boolean((searchQuery || '').trim()); // no moving inside search results
    const at = one ? one.number - 1 : 0;
    return {
      label: one ? one.title : countSongs(chosen.length),
      actions: [
        { id: 'playing', label: 'Playing now', icon: Play, variant: 'secondary', hidden: !one, action: log.play, args: [{ playlist_song_id: one?.id }] },
        { id: 'up', label: 'Move up', icon: ArrowUp, hidden: fixed, disabled: at === 0, onClick: () => move(one.id, at - 1) },
        { id: 'down', label: 'Move down', icon: ArrowDown, hidden: fixed, disabled: at === ordered.length - 1, onClick: () => move(one.id, at + 1) },
        { id: 'first', label: 'Move to top', icon: ArrowUpToLine, hidden: fixed, disabled: at === 0, onClick: () => move(one.id, 0) },
        { id: 'remove', label: 'Remove', icon: Trash2, variant: 'danger', action: removeSongs, args: [ids] },
      ],
    };
  });

  const afterChange = () => { picks.clear(); refetch(); log.refresh(); };
  const after = { onSuccess: afterChange, onError: () => { refetch(); log.refresh(); } };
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
        { id: 'to-playlist', label: 'Add to playlist', icon: ListMusic, action: addRequests, args: [ids], hidden: ids.every((id) => taken.has(id)) },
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
        selection={onLog ? log.selection : onPlaylist ? playlistPicks.selection : picks.selection}
        card={onLog ? log.card : onPlaylist ? { description: shown ? 'Guests see this on your songs page, in this order.' : 'Only you and your team see this until you show it to guests.' } : undefined}
        actions={onLog ? log.actions : onPlaylist ? [
          { id: 'add-song', label: 'Add a song', icon: Plus, variant: 'secondary', onClick: () => setAdding(true) },
          { id: 'show-playlist', label: shown ? 'Hide from guests' : 'Show to guests', icon: shown ? EyeOff : Eye, action: showToGuests, args: [!shown], hidden: !shown && playlist.length === 0 },
          { id: 'select-songs', label: 'Select all', icon: ListChecks, onClick: () => playlistPicks.set(playlistRows.map((song) => song.id)), hidden: playlistRows.length === 0 },
        ] : [
          { id: 'select-all', label: 'Select all', icon: ListChecks, onClick: () => picks.set(filteredSongs.map((song) => song.id)), hidden: filteredSongs.length === 0 },
          { id: 'refresh', readOnly: true, label: 'Refresh', icon: RefreshCw, onClick: () => refetch(), disabled: loading },
        ]}
        hero={
          <AdminPageHero
            title="Song Requests"
            description="What your guests want to hear, your playlist, and what played"
            breadcrumb="Songs"
          />
        }
        summary={<AdminSummaryCards cards={cards} />}
        search="Search songs…"
        filters={onPlaylist || onLog ? undefined : { view: { options: ['list', 'grid'], value: viewMode, onChange: setViewMode } }}
        panel={{
          id: 'songs',
          title: 'Songs',
          icon: Music,
          subtitle: 'Checked for new requests every 30 seconds',
          items: [
            { id: 'all', label: 'All requests', icon: Music, count: songs.length },
            { id: 'pending', label: 'Not played yet', icon: Clock, count: songs.filter(song => !song.is_played).length },
            { id: 'played', label: 'Played requests', icon: Check, count: songs.filter(song => song.is_played).length },
            { id: 'playlist', label: 'Our playlist', icon: ListMusic, count: playlist.length },
            { id: 'log', label: 'Song log', icon: History, count: log.songs.length },
          ],
          activeId: filter,
          onChange: setFilter,
        }}
      >
        {onLog ? log.view : onPlaylist ? (
          playlistLoading ? (
            <EmptyState loading />
          ) : playlistRows.length === 0 ? (
            <EmptyState icon={ListMusic} message="No songs on your playlist yet" searchQuery={searchQuery} action={{ label: 'Add a song', icon: Plus, onClick: () => setAdding(true) }} />
          ) : (
            <PickList
              rows={playlistRows}
              picks={playlistPicks}
              describe={(song) => ({
                title: song.title,
                leading: (
                  <>
                    <PickMark picked={playlistPicks.has(song.id)} className="mt-0.5" />
                    <span className="w-6 shrink-0 text-right text-sm leading-6 text-tone-500">{song.number}</span>
                  </>
                ),
                children: (
                  <>
                    {song.artist && <p className="text-sm text-tone-600">{song.artist}</p>}
                    {(song.asked_by || playedAt.has(song.id)) && (
                      <p className="mt-1 text-xs text-tone-500">{[song.asked_by && `Asked for by ${song.asked_by}`, playedAt.has(song.id) && `Played at ${songTime(playedAt.get(song.id))}`].filter(Boolean).join(' · ')}</p>
                    )}
                  </>
                ),
              })}
            />
          )
        ) : loading && songs.length === 0 ? (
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
                  {song.artist && <p className="text-sm text-tone-600">{song.artist}</p>}
                  <p className="mt-1 text-xs text-tone-500">Asked for by {song.guest_name} · {song.requested_at}{taken.has(song.id) && ' · on your playlist'}</p>
                </>
              ),
            })}
          />
        )}
        <AddSongDialog isOpen={adding} onClose={() => setAdding(false)} action={addSong} />
        {log.dialog}
    </Page>
  );
}
