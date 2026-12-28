import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SongLookup from './SongLookup';
import { playedSongService } from '../services/api';

vi.mock('../services/api', () => ({ playedSongService: { getForGuests: vi.fn() } }));
const press = (name) => userEvent.click(screen.getByRole('button', { name }));

describe('What was that song?', () => {
  beforeEach(() => vi.clearAllMocks());

  it('looks only when asked, and gives Kenyan times under each day', async () => {
    playedSongService.getForGuests.mockResolvedValue({ data: { songs: [
      { id: 2, title: 'Malaika', artist: '', played_at: '2027-01-02T21:10:00Z' },
      { id: 1, title: 'Perfect', artist: 'Ed Sheeran', played_at: '2027-01-02T20:50:00Z' },
    ] } });
    render(<SongLookup />);
    expect(playedSongService.getForGuests).not.toHaveBeenCalled();

    await press('See what played');
    expect(await screen.findByText('Malaika')).toBeInTheDocument();
    expect(screen.getByText('12:10 am')).toBeInTheDocument();
    expect(screen.getByText('11:50 pm')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent)).toEqual(['Sunday 3 January', 'Saturday 2 January']);
  });

  it('shows the latest ten until asked for all', async () => {
    playedSongService.getForGuests.mockResolvedValue({ data: { songs: Array.from({ length: 12 }, (_, i) => ({ id: i, title: `Song ${i}`, artist: '', played_at: '2027-01-02T18:40:00Z' })) } });
    render(<SongLookup />);
    await press('See what played');
    expect(await screen.findAllByRole('listitem')).toHaveLength(10);
    await press('See all 12 songs');
    expect(screen.getAllByRole('listitem')).toHaveLength(12);
  });

  it('says so when nothing has played, or it didn’t load', async () => {
    playedSongService.getForGuests.mockResolvedValueOnce({ data: { songs: [] } }).mockRejectedValueOnce(new Error('offline'));
    render(<SongLookup />);
    await press('See what played');
    expect(await screen.findByText(/No songs yet/)).toBeInTheDocument();
    await press('Look again');
    expect(await screen.findByText(/didn’t load/)).toBeInTheDocument();
  });
});
