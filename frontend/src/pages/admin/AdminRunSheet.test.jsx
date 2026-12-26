import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import { SearchProvider } from '@okjt/dashboard'
import AdminRunSheet from './AdminRunSheet'
import { runSheetText } from '../../config/runSheet'

const add = vi.fn(() => Promise.resolve({ data: {} }))
vi.mock('../../services/api', () => ({
  runSheetService: { add: (...a) => add(...a), update: vi.fn(), remove: vi.fn(), dismissConflict: vi.fn() },
}))

const reception = {
  id: 1, name: 'Reception', event_date: '2026-12-12', venue: 'Garden Venue', is_main: true,
  slots: [
    { id: 10, title: 'Décor set-up', start_time: '07:00', end_time: '10:00', kind: 'setup', owner: null, vendor: { id: 3, name: 'Bloom Décor' }, location: 'Main tent' },
    { id: 11, title: 'MC welcomes guests', start_time: '14:30', end_time: null, kind: 'programme', owner: { id: 5, name: 'Brian Otieno', label: 'MC' }, vendor: null, location: null },
    { id: 12, title: 'Dance floor opens', start_time: '21:00', end_time: '00:30', kind: 'programme', owner: null, vendor: { id: 4, name: 'DJ Sample' }, location: null },
  ],
  conflicts: [{ id: 7, kind: 'run_sheet_curfew', title: 'Music on the run-sheet goes past the venue’s time for music to stop', message: '“Dance floor opens” (DJ Sample) runs until 00:30, but Garden Venue’s rules say music must be off by 23:00.' }],
}
vi.mock('../../hooks/useApiHooks', () => ({
  useRunSheet: () => ({ data: { events: [reception, { id: 2, name: 'Ruracio', event_date: '2026-10-03', venue: null, is_main: false, slots: [], conflicts: [] }], owners: [{ id: 5, name: 'Brian Otieno', label: 'MC' }], vendors: [{ id: 4, name: 'DJ Sample' }], kinds: [] }, isLoading: false, refetch: vi.fn() }),
}))

const renderPage = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <AuthContext.Provider value={{ user: { id: 1, role: 'owner' }, isAuthenticated: true }}>
      <MemoryRouter><SearchProvider><AdminRunSheet /></SearchProvider></MemoryRouter>
    </AuthContext.Provider>
  </QueryClientProvider>,
)

describe('Run-sheet page', () => {
  it('shows the main event’s slots, who is on them and the clash found', () => {
    renderPage()
    expect(screen.getByRole('heading', { name: 'Reception' })).toBeInTheDocument()
    expect(screen.getByText('07:00–10:00')).toBeInTheDocument()
    expect(screen.getByText('Set-up')).toBeInTheDocument()
    expect(screen.getByText('Brian Otieno (MC)')).toBeInTheDocument()
    expect(screen.getByText(/Check: Music on the run-sheet/)).toBeInTheDocument()
  })

  it('adds a slot with an owner', async () => {
    renderPage()
    fireEvent.click(screen.getAllByRole('button', { name: /Add a slot/ })[0])
    fireEvent.change(await screen.findByLabelText('What happens'), { target: { value: 'Speeches' } })
    fireEvent.change(screen.getByLabelText('Starts'), { target: { value: '16:00' } })
    fireEvent.change(screen.getByLabelText('Who’s on it'), { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save slot' }))
    await waitFor(() => expect(add).toHaveBeenCalledWith(1, expect.objectContaining({ title: 'Speeches', start_time: '16:00', wedding_role_id: 5, kind: 'programme' })))
  })
})

describe('runSheetText', () => {
  it('gives the team every slot and guests only the programme', () => {
    const team = runSheetText(reception, reception.slots)
    expect(team).toContain('07:00–10:00  Décor set-up [Set-up] — Bloom Décor, Main tent')
    expect(team).toContain('14:30  MC welcomes guests — Brian Otieno (MC)')
    const guests = runSheetText(reception, reception.slots, { team: false })
    expect(guests).not.toContain('Décor set-up')
    expect(guests).toContain('21:00–00:30  Dance floor opens')
    expect(guests).not.toContain('DJ Sample')
  })
})
