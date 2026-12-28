import { useState } from 'react';
import { Music, RefreshCw } from 'lucide-react';
import { Button } from '@okjt/ui';
import { playedSongService } from '../services/api';
import { byDay, songTime } from '../utils/songTimes';

const FIRST = 10;

/**
 * "What was that song?" on a guest's invitation: what played, and when, the
 * latest first. It's read when they ask, not on a timer: a whole wedding may
 * be on one network.
 */
export default function SongLookup() {
  const [songs, setSongs] = useState(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [all, setAll] = useState(false);

  const look = async () => {
    setLoading(true);
    try {
      const { data } = await playedSongService.getForGuests();
      setSongs(data.songs || []);
      setFailed(false);
    } catch {
      setFailed(true);
    }
    setLoading(false);
  };

  const days = byDay((all ? songs : songs?.slice(0, FIRST)) || []);

  return (
    <section className="overflow-hidden rounded-2xl border border-palette-light-brown/50 bg-white p-5 shadow-sm" aria-labelledby="song-lookup">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-palette-cream text-palette-cinnamon">
          <Music className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h3 id="song-lookup" className="font-serif text-xl text-palette-cinnamon!">What was that song?</h3>
          <p className="text-sm text-stone-600">Heard one you liked? Find it by the time it played.</p>
        </div>
      </div>

      <div aria-live="polite">
        {failed && <p className="mt-4 text-sm text-red-700">The songs didn’t load. Please try again.</p>}
        {songs?.length === 0 && !failed && <p className="mt-4 text-sm text-stone-600">No songs yet. Look again once the music starts.</p>}
        {days.map(({ day, songs: played }) => (
          <div key={day} className="mt-4">
            {days.length > 1 && <h4 className="mb-1 text-sm font-semibold text-stone-700">{day}</h4>}
            <ul>
              {played.map((song) => (
                <li key={song.id} className="flex items-baseline gap-4 border-b border-stone-200 py-2.5">
                  <time dateTime={song.played_at} className="w-[4.5rem] shrink-0 text-sm tabular-nums text-stone-600">{songTime(song.played_at)}</time>
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    <span className="block font-medium text-stone-800">{song.title}</span>
                    {song.artist && <span className="block text-sm text-stone-600">{song.artist}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <Button fullWidth icon={songs ? RefreshCw : Music} loading={loading} onClick={look}>{songs ? 'Look again' : 'See what played'}</Button>
        {!all && songs?.length > FIRST && <Button fullWidth onClick={() => setAll(true)}>See all {songs.length} songs</Button>}
      </div>
    </section>
  );
}
