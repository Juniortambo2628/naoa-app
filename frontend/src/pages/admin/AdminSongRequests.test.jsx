import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SearchProvider } from '@okjt/dashboard';
import '../../i18n';
import AuthContext from '../../context/AuthContext';
import AdminSongRequests from './AdminSongRequests';
import { contentService, playedSongService, playlistService, songRequestService } from '../../services/api';

const requests = [
  { id: 7, song_title: 'Sura Yako', artist: 'Sauti Sol', guest_name: 'An Example Guest', is_played: false, requested_at: '1 hour ago' },
  { id: 8, song_title: 'Perfect', artist: 'Ed Sheeran', guest_name: 'Another Guest', is_played: false, requested_at: '1 hour ago' },
];
const playlist = [
  { id: 1, title: 'Perfect', artist: 'Ed Sheeran', song_request_id: 8, asked_by: 'Another Guest' },
  { id: 2, title: 'Halo', artist: 'Beyoncé', song_request_id: null, asked_by: null },
];
const updateLocalContent = vi.fn();
vi.mock('../../context/ContentContext', () => ({ useContent: () => ({ contents: { playlist: { content: { title: 'Ours' } } }, isVisible: () => false, updateLocalContent }) }));
vi.mock('../../hooks/useApiHooks', () => ({
  useSongRequests: () => ({ data: { songs: requests, stats: { total: 2, played: 0, pending: 2 } }, isLoading: false, refetch: vi.fn() }),
  usePlaylist: () => ({ data: playlist, isLoading: false, refetch: vi.fn() }),
}));
vi.mock('../../services/api', () => ({
  songRequestService: { search: vi.fn(async () => ({ data: { songs: [] } })), setPlayed: vi.fn(), delete: vi.fn() },
  playlistService: { add: vi.fn(async () => ({ data: { added: 1, already: 0, full: false } })), addRequests: vi.fn(async () => ({ data: { added: 1, already: 0, full: false } })), reorder: vi.fn(async () => ({})), remove: vi.fn(async () => ({})) },
  playedSongService: { getAll: vi.fn(async () => ({ data: { songs: [{ id: 5, title: 'Halo', artist: 'Beyoncé', played_at: '2027-01-02T18:40:00Z', playlist_song_id: 2 }] } })), add: vi.fn(async (song) => ({ data: { song: { title: 'Halo', played_at: '2027-01-02T18:40:00Z', ...song }, already: false } })), remove: vi.fn(async () => ({})) },
  contentService: { update: vi.fn(async () => ({})) },
}));

const open = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <AuthContext.Provider value={{ user: { id: 1, role: 'owner' }, isAuthenticated: true }}>
      <MemoryRouter><SearchProvider><AdminSongRequests /></SearchProvider></MemoryRouter>
    </AuthContext.Provider>
  </QueryClientProvider>,
);
const press = async (name) => userEvent.click((await screen.findAllByRole('button', { name }))[0]);
const openPlaylist = () => userEvent.click(within(screen.getByRole('complementary', { name: 'Songs' })).getByRole('button', { name: /Our playlist/i }));

describe('Songs: requests and the playlist', () => {
  beforeEach(() => vi.clearAllMocks());

  it('adds what a guest asked for, and says which are there already', async () => {
    open();
    expect(screen.getByText(/Another Guest · 1 hour ago · on your playlist/)).toBeInTheDocument();
    await press('Sura Yako');
    await press(/Add to playlist/i);
    expect(playlistService.addRequests).toHaveBeenCalledWith([7]);
  });

  it('puts the songs in order', async () => {
    open();
    await openPlaylist();
    await press('Halo');
    await press(/Move up/i);
    expect(playlistService.reorder).toHaveBeenCalledWith([2, 1]);
  });

  it('takes the couple’s own songs, one after another', async () => {
    open();
    await openPlaylist();
    await press(/Add a song/i);
    const dialog = screen.getByRole('dialog', { name: 'Add a Song' });
    await userEvent.type(within(dialog).getByRole('combobox', { name: 'Song' }), 'Malaika');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add to Playlist' }));
    expect(playlistService.add).toHaveBeenCalledWith({ title: 'Malaika', artist: '' });
    await waitFor(() => expect(within(dialog).getByRole('combobox', { name: 'Song' })).toHaveValue(''));
  });

  it('closes the suggestions with Escape, not the dialog', async () => {
    songRequestService.search.mockResolvedValueOnce({ data: { songs: [{ title: 'Malaika', artist: 'An Example Band' }] } });
    open();
    await openPlaylist();
    await press(/Add a song/i);
    await userEvent.type(screen.getByRole('combobox', { name: 'Song' }), 'mal');
    await screen.findByRole('option');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('option')).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Add a Song' })).toBeInTheDocument();
  });

  it('notes a playlist song as it plays, and says when it played', async () => {
    open();
    await openPlaylist();
    expect(await screen.findByText('Played at 9:40 pm')).toBeInTheDocument();
    await press('Halo');
    await press(/Playing now/i);
    expect(playedSongService.add).toHaveBeenCalledWith({ playlist_song_id: 2 });
  });

  it('keeps a log: a missed song with its time, shown to guests when ready', async () => {
    open();
    await userEvent.click(within(screen.getByRole('complementary', { name: 'Songs' })).getByRole('button', { name: /Song log/i }));
    expect(await screen.findByText('9:40 pm')).toBeInTheDocument();
    await press(/Show to guests/i);
    expect(contentService.update).toHaveBeenCalledWith('played_songs', { is_visible: true, content: {} });

    await press(/Note a song/i);
    const dialog = screen.getByRole('dialog', { name: 'Note a Song' });
    await userEvent.type(within(dialog).getByRole('combobox', { name: 'Song' }), 'Malaika');
    fireEvent.change(within(dialog).getByLabelText('Time it played'), { target: { value: '20:15' } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add to Song Log' }));
    expect(playedSongService.add).toHaveBeenCalledWith({ title: 'Malaika', artist: '', time: '20:15' });
  });

  it('is shown to guests only when the couple says so, keeping their words', async () => {
    open();
    await openPlaylist();
    expect(screen.getByText(/Only you and your team see this/)).toBeInTheDocument();
    await press(/Show to guests/i);
    expect(contentService.update).toHaveBeenCalledWith('playlist', { is_visible: true, content: { title: 'Ours' } });
    await waitFor(() => expect(updateLocalContent).toHaveBeenCalledWith('playlist', { is_visible: true }));
  });
});
