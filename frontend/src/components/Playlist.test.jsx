import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '../i18n';
import Playlist from './Playlist';
import { playlistService } from '../services/api';

vi.mock('../services/api', () => ({ playlistService: { getForGuests: vi.fn() } }));

const gives = (songs) => playlistService.getForGuests.mockResolvedValue({ data: { songs } });
const many = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, title: `Song ${i + 1}`, artist: 'An Example Band' }));

describe('Playlist, for guests', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists the songs in order, the first twenty until asked for them all', async () => {
    gives(many(23));
    render(<Playlist title="Amina & Tom’s Songs" />);
    expect(await screen.findAllByRole('listitem')).toHaveLength(20);
    expect(screen.getByRole('heading', { name: 'Amina & Tom’s Songs' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'See all 23 songs' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(23);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('says so when there are no songs, or stays out of the way beside the request form', async () => {
    gives([]);
    const { unmount } = render(<Playlist />);
    expect(await screen.findByText(/still choosing our songs/)).toBeInTheDocument();
    unmount();

    const { container } = render(<Playlist quiet />);
    await waitFor(() => expect(playlistService.getForGuests).toHaveBeenCalledTimes(2));
    expect(container).toBeEmptyDOMElement();
  });

  it('says so when it could not be loaded', async () => {
    playlistService.getForGuests.mockRejectedValue(new Error('offline'));
    render(<Playlist />);
    expect(await screen.findByText(/didn’t load/)).toBeInTheDocument();
  });
});
