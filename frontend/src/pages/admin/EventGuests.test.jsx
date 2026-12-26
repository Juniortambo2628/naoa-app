import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import { SearchProvider } from '@okjt/dashboard'
import EventGuests from './EventGuests'
import { eventService } from '../../services/api'

const event = { id: 2, name: 'Ayie', event_date: '2026-11-14', venue: 'Mama’s home, Kisumu', is_main: false }
const eventGuests = [
  { id: 10, name: 'Otieno Owino', group: 'Family', unique_code: 'OTI10', email: 'o@example.com', role: 'Jagam', rsvp_status: 'confirmed', invited_via: 'whatsapp', invitation: { status: 'sent' } },
  { id: 11, name: 'Akinyi', parent_guest_id: 10, unique_code: 'AKI11', rsvp_status: 'pending', invitation: null },
]
const allGuests = [
  { id: 10, name: 'Otieno Owino', group: 'Family' },
  { id: 11, name: 'Akinyi', parent_guest_id: 10 },
  { id: 12, name: 'Brian Kip', group: 'Friends' },
  { id: 13, name: 'Wanjiru', group: 'Family' },
]

vi.mock('../../hooks/useApiHooks', () => ({
  useEventGuests: () => ({
    data: { guests: eventGuests, counts: { invited: 2, confirmed: 1, pending: 1, declined: 0, checked_in: 0 }, guest_limit: null },
    isLoading: false,
    refetch: vi.fn(),
  }),
  useGuests: () => ({ data: allGuests }),
  useSchedule: () => ({ data: [{ id: 1, name: 'Wedding day', is_main: true }, event] }),
}))
vi.mock('../../services/api', () => ({
  eventService: { invite: vi.fn(), remove: vi.fn(), updateGuest: vi.fn() },
  invitationService: { send: vi.fn(), sendBulk: vi.fn() },
}))

const renderPage = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <AuthContext.Provider value={{ user: { id: 1, role: 'owner' }, isAuthenticated: true }}>
      <MemoryRouter><SearchProvider><EventGuests event={event} onChangeEvent={() => {}} /></SearchProvider></MemoryRouter>
    </AuthContext.Provider>
  </QueryClientProvider>,
)

describe('An event’s own guest list', () => {
  it('shows who is invited, their role and their answer for this event', () => {
    renderPage()
    expect(screen.getByRole('heading', { name: 'Ayie', level: 1 })).toBeInTheDocument()
    const otieno = screen.getByRole('button', { name: 'Otieno Owino' }).closest('li')
    expect(within(otieno).getByText('Jagam · Family')).toBeInTheDocument()
    expect(within(otieno).getByText('Coming')).toBeInTheDocument()
    expect(within(otieno).getByText('Invitation sent, by WhatsApp')).toBeInTheDocument()
    expect(screen.getByText('Plus-one of Otieno Owino')).toBeInTheDocument()
  })

  it('changes a guest’s answer for this event only', async () => {
    eventService.updateGuest.mockResolvedValue({ data: {} })
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Akinyi' }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    fireEvent.change(await screen.findByLabelText('Answer'), { target: { value: 'declined' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(eventService.updateGuest).toHaveBeenCalledWith(2, 11, { rsvp_status: 'declined' }))
  })

  it('invites more guests from the wedding’s list, with a role', async () => {
    eventService.invite.mockResolvedValue({ data: { added: 1 } })
    renderPage()
    fireEvent.click(screen.getAllByRole('button', { name: /Add guests/ })[0])

    const offered = screen.getByRole('checkbox', { name: /Wanjiru/ }).closest('ul')
    // Already invited guests and plus-ones aren't offered.
    expect(within(offered).getAllByRole('checkbox').map((box) => box.closest('label').textContent))
      .toEqual([expect.stringContaining('Brian Kip'), expect.stringContaining('Wanjiru')])
    fireEvent.click(within(offered).getByRole('checkbox', { name: /Wanjiru/ }))
    fireEvent.change(screen.getByLabelText('Role at this event (optional)'), { target: { value: 'Aunt' } })
    fireEvent.click(screen.getByRole('button', { name: /Invite 1 to Ayie/ }))

    await waitFor(() => expect(eventService.invite).toHaveBeenCalledWith(2, [13], { role: 'Aunt' }))
  })
})
