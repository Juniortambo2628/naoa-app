import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import { ConfirmHost } from '@okjt/ui'
import Team from './Team'

const team = {
  account: { id: 1, name: 'Zawadi Events' },
  weddings: [{ id: 1, name: 'Amina & Tom', slug: 'amina-tom' }, { id: 2, name: 'Lulu & Sam', slug: 'lulu-sam' }],
  members: [
    { id: 1, name: 'Zawadi', email: 'zawadi@events.example', role: 'owner', all_weddings: false, wedding_role: 'editor', pending: false, wedding_ids: [1, 2], is_you: true },
    { id: 2, name: 'Imani', email: 'imani@events.example', role: 'staff', all_weddings: false, wedding_role: 'viewer', pending: true, wedding_ids: [2], is_you: false },
  ],
}

vi.mock('../../services/api', () => ({
  teamService: {
    get: vi.fn(() => Promise.resolve({ data: team })),
    invite: vi.fn(() => Promise.resolve({ data: { id: 3, emailed: true } })),
    update: vi.fn(() => Promise.resolve({ data: {} })),
    remove: vi.fn(() => Promise.resolve({ data: {} })),
  },
}))

const renderTeam = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AuthContext.Provider value={{ isAuthenticated: true, loading: false }}>
      <MemoryRouter><ConfirmHost /><Team /></MemoryRouter>
    </AuthContext.Provider>
  </QueryClientProvider>,
)

describe('Team', () => {
  it('shows who works on which weddings', async () => {
    renderTeam()
    expect(await screen.findByText('Viewer on Lulu & Sam')).toBeInTheDocument()
    expect(screen.getByText(/invitation not accepted yet/)).toBeInTheDocument()
    expect(screen.getByText('Account owner')).toBeInTheDocument()
  })

  it('invites to chosen weddings with a role', async () => {
    const { teamService } = await import('../../services/api')
    renderTeam()
    fireEvent.click(await screen.findByRole('button', { name: /Add to team/ }))
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Baraka' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'baraka@events.example' } })
    fireEvent.click(screen.getByLabelText('All weddings, including new ones'))
    const send = screen.getByRole('button', { name: 'Send Invitation' })
    expect(send).toBeDisabled()
    fireEvent.click(screen.getByLabelText('Amina & Tom'))
    fireEvent.click(send)

    await waitFor(() => expect(teamService.invite).toHaveBeenCalledWith({
      name: 'Baraka', email: 'baraka@events.example', wedding_role: 'editor', all_weddings: false, wedding_ids: [1],
    }))
  })

  it('asks before removing someone', async () => {
    const { teamService } = await import('../../services/api')
    renderTeam()
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }))
    const ask = await screen.findByRole('alertdialog', { name: 'Remove Imani from your team?' })
    expect(teamService.remove).not.toHaveBeenCalled()
    fireEvent.click(within(ask).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(teamService.remove).toHaveBeenCalledWith(2))
  })
})
