import { useState } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '../i18n';
import SongPicker from './SongPicker';
import { songRequestService } from '../services/api';

vi.mock('../services/api', () => ({ songRequestService: { search: vi.fn() } }));

const SONGS = [{ title: 'Perfect', artist: 'Ed Sheeran' }, { title: 'Perfect', artist: 'An Example Band' }];

function Form({ onSubmit }) {
  const [song, setSong] = useState({ name: '', artist: '' });
  return <form onSubmit={(e) => { e.preventDefault(); onSubmit(song); }}><SongPicker value={song} onChange={setSong} /></form>;
}

describe('SongPicker', () => {
  const song = () => screen.getByRole('combobox', { name: 'Song' });
  const artist = () => screen.getByRole('textbox', { name: 'Artist' });

  beforeEach(() => {
    vi.clearAllMocks();
    songRequestService.search.mockResolvedValue({ data: { songs: SONGS } });
  });

  it('offers songs as you type, and choosing one fills both fields', async () => {
    render(<Form onSubmit={vi.fn()} />);
    await userEvent.type(song(), 'perf');
    await userEvent.click((await screen.findAllByRole('option'))[1]);

    expect(song()).toHaveValue('Perfect');
    expect(artist()).toHaveValue('An Example Band');
    expect(screen.queryByRole('option')).toBeNull();
    expect(songRequestService.search).toHaveBeenCalledTimes(1);
    expect(songRequestService.search).toHaveBeenCalledWith('perf');
  });

  it('works from the keyboard, and Enter on a song does not send the form', async () => {
    const onSubmit = vi.fn();
    render(<Form onSubmit={onSubmit} />);
    await userEvent.type(song(), 'perf');
    await screen.findAllByRole('option');
    await userEvent.keyboard('{ArrowDown}');
    expect(song()).toHaveAttribute('aria-activedescendant', screen.getAllByRole('option')[0].id);
    await userEvent.keyboard('{Enter}');

    expect(artist()).toHaveValue('Ed Sheeran');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('takes any other song, even when the list cannot be reached', async () => {
    songRequestService.search.mockRejectedValue(new Error('offline'));
    render(<Form onSubmit={vi.fn()} />);
    await userEvent.type(song(), 'Our Own Song');
    await userEvent.type(artist(), 'An Example Band');
    await waitFor(() => expect(songRequestService.search).toHaveBeenCalled());

    expect(song()).toHaveValue('Our Own Song');
    expect(artist()).toHaveValue('An Example Band');
    expect(screen.queryByRole('option')).toBeNull();
  });
});
