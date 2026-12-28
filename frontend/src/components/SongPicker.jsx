import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { songRequestService } from '../services/api';

const GUEST = {
  label: 'input-label',
  field: 'input-field',
  list: 'absolute z-50 mt-2 max-h-72 w-full overflow-y-auto rounded-xl border-2 border-stone-200 bg-white p-1',
  active: 'bg-stone-100',
  name: 'text-stone-800',
  artist: 'text-stone-600',
};

// As the kit's AdminInput. The songs take their own room, so a dialog doesn't cut them off.
const DASHBOARD = {
  label: 'mb-1 block text-sm font-medium text-tone-600',
  field: 'w-full rounded-lg border border-tone-200 bg-transparent px-4 py-2 text-ink transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20',
  list: 'mt-2 max-h-56 w-full overflow-y-auto rounded-lg border border-tone-200 p-1',
  active: 'bg-accent/10',
  name: 'text-ink',
  artist: 'text-tone-600',
};

/**
 * A song and who sings it. Matching songs are offered as the guest types, and
 * choosing one fills both fields; any other song can simply be typed in.
 * `value` is `{ name, artist }`; `dashboard` gives it the dashboard's look.
 */
export default function SongPicker({ value, onChange, dashboard = false }) {
  const { t } = useTranslation();
  const id = useId();
  const look = dashboard ? DASHBOARD : GUEST;
  const [songs, setSongs] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [typed, setTyped] = useState('');
  const list = useRef(null);
  const query = typed.trim();

  useEffect(() => {
    if (query.length < 2) return undefined;
    let current = true;
    const wait = setTimeout(async () => {
      try {
        const { data } = await songRequestService.search(query);
        if (current) setSongs(data.songs || []);
      } catch {
        // No suggestions: the song can still be typed in.
        if (current) setSongs([]);
      }
      if (current) setActive(-1);
    }, 250);
    return () => { current = false; clearTimeout(wait); };
  }, [query]);

  useEffect(() => {
    list.current?.children[active]?.scrollIntoView?.({ block: 'nearest' });
  }, [active]);

  const shown = open && query.length >= 2 ? songs : [];

  const choose = (song) => {
    onChange({ name: song.title, artist: song.artist });
    setTyped('');
    setSongs([]);
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (shown.length === 0) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((now) => (now === -1 && step === -1 ? shown.length - 1 : (now + step + shown.length) % shown.length));
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      choose(shown[active]);
    } else if (e.key === 'Escape') {
      // Closes the songs, not the dialog they're in.
      e.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="relative">
        <label htmlFor={`${id}-song`} className={look.label}>{t('songs.song')}</label>
        <input
          id={`${id}-song`}
          type="text"
          role="combobox"
          aria-expanded={shown.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={shown.length > 0 && active >= 0 ? `${id}-${active}` : undefined}
          autoComplete="off"
          maxLength={200}
          className={look.field}
          placeholder={t('songs.song_placeholder')}
          value={value.name}
          onChange={(e) => {
            onChange({ ...value, name: e.target.value });
            setTyped(e.target.value);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => setOpen(false)}
        />
        <ul
          id={`${id}-list`}
          ref={list}
          role="listbox"
          aria-label={t('songs.suggestions')}
          hidden={shown.length === 0}
          className={look.list}
        >
          {shown.map((song, index) => (
            <li
              key={`${song.title}|${song.artist}`}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === active}
              // Before the field loses focus, which closes the list.
              onMouseDown={(e) => { e.preventDefault(); choose(song); }}
              onMouseEnter={() => setActive(index)}
              className={`cursor-pointer rounded-lg px-4 py-2.5 text-left ${index === active ? look.active : ''}`}
            >
              <span className={`block font-medium ${look.name}`}>{song.title}</span>
              <span className={`block text-sm ${look.artist}`}>{song.artist}</span>
            </li>
          ))}
        </ul>
        <p className="sr-only" role="status">{shown.length > 0 ? t('songs.suggestions_count', { total: shown.length }) : ''}</p>
      </div>
      <div>
        <label htmlFor={`${id}-artist`} className={look.label}>{t('songs.artist')}</label>
        <input
          id={`${id}-artist`}
          type="text"
          autoComplete="off"
          maxLength={200}
          className={look.field}
          placeholder={t('songs.artist_placeholder')}
          value={value.artist}
          onChange={(e) => onChange({ ...value, artist: e.target.value })}
        />
      </div>
    </div>
  );
}
