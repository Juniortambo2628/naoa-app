import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@okjt/ui';
import { AdminModal } from '@okjt/dashboard';
import SongPicker from '../SongPicker';

const NO_SONG = { name: '', artist: '' };

/** The couple's own songs, one after another: it stays open for the next. `action` takes { title, artist }. */
export default function AddSongDialog({ isOpen, onClose, action }) {
  const [song, setSong] = useState(NO_SONG);

  const add = async (e) => {
    e.preventDefault();
    const saved = await action.run({ title: song.name.trim(), artist: song.artist.trim() });
    if (saved) setSong(NO_SONG);
  };

  return (
    <AdminModal isOpen={isOpen} onClose={onClose} title="Add a Song">
      <form onSubmit={add} className="space-y-5">
        <SongPicker dashboard value={song} onChange={setSong} />
        <Button type="submit" variant="secondary" fullWidth icon={Plus} loading={action.pending} disabled={!song.name.trim()}>Add to Playlist</Button>
      </form>
    </AdminModal>
  );
}
