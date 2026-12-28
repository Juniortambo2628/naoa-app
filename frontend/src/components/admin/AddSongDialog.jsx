import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@okjt/ui';
import { AdminInput, AdminModal } from '@okjt/dashboard';
import SongPicker from '../SongPicker';

const NO_SONG = { name: '', artist: '' };

/**
 * Songs, one after another: it stays open for the next. `action` takes
 * { title, artist }, and with `askTime` the time it played ("21:40"), if given.
 */
export default function AddSongDialog({ isOpen, onClose, action, title = 'Add a Song', save = 'Add to Playlist', askTime = false }) {
  const [song, setSong] = useState(NO_SONG);
  const [time, setTime] = useState('');

  const add = async (e) => {
    e.preventDefault();
    const saved = await action.run({ title: song.name.trim(), artist: song.artist.trim(), ...(time ? { time } : {}) });
    if (saved) {
      setSong(NO_SONG);
      setTime('');
    }
  };

  return (
    <AdminModal isOpen={isOpen} onClose={onClose} title={title}>
      <form onSubmit={add} className="space-y-5">
        <SongPicker dashboard value={song} onChange={setSong} />
        {askTime && (
          <div>
            <AdminInput label="Time it played" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            <p className="mt-1 text-xs text-tone-500">Leave it empty if it’s playing now.</p>
          </div>
        )}
        <Button type="submit" variant="secondary" fullWidth icon={Plus} loading={action.pending} disabled={!song.name.trim()}>{save}</Button>
      </form>
    </AdminModal>
  );
}
