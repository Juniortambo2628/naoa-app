import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Music } from 'lucide-react';
import { Button, Skeleton } from '@okjt/ui';
import { playlistService } from '../services/api';

const FIRST = 20;

/**
 * The couple's playlist, for guests: the songs in the couple's order, the
 * first ones until someone asks for them all.
 *
 * @param {string} [title] - its heading; without one the page above names it
 * @param {boolean} [quiet] - leave it out altogether while it has no songs
 */
export default function Playlist({ title, text, quiet = false }) {
  const { t } = useTranslation();
  const [songs, setSongs] = useState(null);
  const [failed, setFailed] = useState(false);
  const [all, setAll] = useState(false);

  useEffect(() => {
    let current = true;
    playlistService.getForGuests()
      .then(({ data }) => { if (current) setSongs(data.songs || []); })
      .catch(() => { if (current) { setFailed(true); setSongs([]); } });
    return () => { current = false; };
  }, []);

  if (quiet && !songs?.length) return null;

  return (
    <section className="card-elevated mx-auto mb-8 max-w-5xl" aria-label={title || t('songs.playlist')}>
      {title && (
        <h2 className="mb-2 text-2xl" style={{ fontFamily: "'Great Vibes', cursive", color: '#A67B5B' }}>{title}</h2>
      )}
      {title && text && <p className="mb-4" style={{ color: '#6B5D52' }}>{text}</p>}
      {songs === null ? (
        <div className="space-y-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="text" height="44px" />)}</div>
      ) : songs.length === 0 ? (
        <div className="py-10 text-center" style={{ color: '#6B5D52' }}>
          <Music className="mx-auto mb-4 h-12 w-12 opacity-30" aria-hidden="true" />
          <p>{t(failed ? 'songs.playlist_failed' : 'songs.playlist_empty')}</p>
        </div>
      ) : (
        <>
          <ol className="gap-x-10 md:columns-2">
            {(all ? songs : songs.slice(0, FIRST)).map((song, index) => (
              <li key={song.id} className="flex break-inside-avoid items-baseline gap-4 border-b border-stone-200 py-3">
                <span aria-hidden="true" className="w-6 shrink-0 text-right text-sm text-stone-600">{index + 1}</span>
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  <span className="block font-medium text-stone-800">{song.title}</span>
                  {song.artist && <span className="block text-sm text-stone-600">{song.artist}</span>}
                </span>
              </li>
            ))}
          </ol>
          {!all && songs.length > FIRST && (
            <div className="mt-6 text-center">
              <Button variant="outline" onClick={() => setAll(true)}>{t('songs.playlist_all', { total: songs.length })}</Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
