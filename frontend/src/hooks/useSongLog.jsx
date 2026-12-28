import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, EyeOff, History, ListChecks, Plus, Trash2 } from 'lucide-react';
import { EmptyState, useAdminAction, useBulkAdminAction, useFilteredItems } from '@okjt/dashboard';
import AddSongDialog from '../components/admin/AddSongDialog';
import { Block, PickList, PickMark } from '../components/admin/Page';
import { useContent } from '../context/ContentContext';
import { contentService, playedSongService } from '../services/api';
import { byDay, songTime } from '../utils/songTimes';
import usePicks from './usePicks';

const SECTION = 'played_songs';
const NONE = [];

/**
 * The song log, a list of the songs page: what played and when, for guests to
 * look up from their invitation ("What was that song?") once it's shown.
 *
 * @param {string} search - what's typed in the page's search
 * @param {Function} onChange - after a change: a request may be played, or not, because of it
 */
export default function useSongLog(search, onChange) {
  const { data: songs = NONE, isLoading, refetch } = useQuery({
    queryKey: ['played-songs'],
    queryFn: async () => (await playedSongService.getAll()).data?.songs ?? NONE,
    refetchInterval: 30000,
  });
  const { contents, isVisible, updateLocalContent } = useContent();
  const [adding, setAdding] = useState(false);
  const shown = isVisible(SECTION);
  const changed = () => { refetch(); onChange(); };

  const play = useAdminAction((song) => playedSongService.add(song), {
    key: () => 'play',
    success: ({ data }) => (data.already ? 'That one is already in the song log' : `${data.song.title}: ${songTime(data.song.played_at)}`),
    onSuccess: changed,
  });
  const remove = useBulkAdminAction((id) => playedSongService.remove(id), {
    confirm: (ids) => (ids.length === 1 ? 'Take this song off the log?' : `Take ${ids.length} songs off the log?`),
    onSuccess: () => { picks.clear(); changed(); },
    onError: changed,
  });
  const show = useAdminAction((visible) => contentService.update(SECTION, { is_visible: visible, content: contents[SECTION]?.content || {} }), {
    key: () => 'show',
    success: (_, visible) => (visible ? 'Guests can look songs up now' : 'Hidden from guests'),
    onSuccess: (_, visible) => updateLocalContent(SECTION, { is_visible: visible }),
  });

  const rows = useFilteredItems(songs, search, (song, typed) => `${song.title} ${song.artist}`.toLowerCase().includes(typed));
  const picks = usePicks(rows, (chosen, ids) => ({
    label: chosen.length === 1 ? chosen[0].title : `${chosen.length} songs`,
    actions: [{ id: 'remove-played', label: 'Remove', icon: Trash2, variant: 'danger', action: remove, args: [ids] }],
  }));
  const days = byDay(rows);
  const list = (played) => (
    <PickList
      rows={played}
      picks={picks}
      describe={(song) => ({
        title: song.title,
        leading: (
          <>
            <PickMark picked={picks.has(song.id)} className="mt-0.5" />
            <span className="w-16 shrink-0 text-sm leading-6 tabular-nums text-tone-500">{songTime(song.played_at)}</span>
          </>
        ),
        children: song.artist && <p className="text-sm text-tone-600">{song.artist}</p>,
      })}
    />
  );

  return {
    songs,
    refresh: refetch,
    play,
    selection: picks.selection,
    card: { description: shown ? 'Guests can look these up from their invitation.' : 'Note each song as it plays. Guests can look them up from their invitation once you show it to them.' },
    actions: [
      { id: 'play-song', label: 'Note a song', icon: Plus, variant: 'secondary', onClick: () => setAdding(true) },
      { id: 'show-log', label: shown ? 'Hide from guests' : 'Show to guests', icon: shown ? EyeOff : Eye, action: show, args: [!shown] },
      { id: 'select-played', label: 'Select all', icon: ListChecks, onClick: () => picks.set(rows.map((song) => song.id)), hidden: rows.length === 0 },
    ],
    view: isLoading ? <EmptyState loading /> : rows.length === 0 ? (
      <EmptyState icon={History} message="No songs noted yet" searchQuery={search} action={{ label: 'Note a song', icon: Plus, onClick: () => setAdding(true) }} />
    ) : days.length === 1 ? list(rows) : days.map(({ day, songs: played }) => <Block key={day} title={day}>{list(played)}</Block>),
    dialog: <AddSongDialog isOpen={adding} onClose={() => setAdding(false)} action={play} title="Note a Song" save="Add to Song Log" askTime />,
  };
}
