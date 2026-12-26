import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import { SearchProvider } from '@okjt/dashboard'
import AdminTeam from './AdminTeam'
import { keyPersonsText } from '../../config/team'

const add = vi.fn(() => Promise.resolve({ data: { added: 2 } }))
const accept = vi.fn(() => Promise.resolve({ data: { added: 4 } }))
vi.mock('../../services/api', () => ({
  weddingTeamService: { add: (...a) => add(...a), update: vi.fn(), remove: vi.fn() },
  suggestionService: { accept: (...a) => accept(...a), dismiss: vi.fn() },
}))

const roleTypes = [
  { key_name: 'bridal_party', label: 'Bridal party', group: 'party', key: false, sided: true },
  { key_name: 'mc', label: 'MC', group: 'day', key: true, sided: false },
  { key_name: 'custom', label: 'Other role', group: 'day', key: true, sided: false },
]
const team = {
  roles: [
    { id: 1, role: 'bridal_party', label: 'Maid of honour', side: 'bride', group: 'party', guest: { id: 11, name: 'Akinyi Achieng', phone: null } },
    { id: 2, role: 'mc', label: 'MC', group: 'day', guest: { id: 12, name: 'Brian Otieno', phone: '0712000111' }, event: { id: 3, name: 'Reception' } },
  ],
  key_persons: [
    { label: 'MC', name: 'Brian Otieno', phone: '0712000111', event: 'Reception', source: 'team' },
    { label: 'Hair and make-up', name: 'Glow by Example', phone: '0733000333', event: null, source: 'vendor' },
  ],
  role_types: roleTypes,
  groups: { party: 'Bridal party', day: 'On the day', family: 'Family, speeches and prayers', committee: 'Committee' },
  can_see_phones: true,
}
vi.mock('../../hooks/useApiHooks', () => ({
  useWeddingTeam: () => ({ data: team, isLoading: false, refetch: vi.fn() }),
  useGuests: () => ({ data: [{ id: 21, name: 'Joy Kerubo', group: 'Bridal Party' }, { id: 22, name: 'Wanjiku Mwangi', group: 'Bridal Party' }, { id: 23, name: 'Uncle Tom', group: 'Family' }] }),
  useSchedule: () => ({ data: [{ id: 3, name: 'Reception' }] }),
  useSuggestions: () => ({ data: [{ id: 9, rule: 'bridal_party_added', title: 'Your bridal party is on the team', detail: 'Make-up, outfits, rooms.', tasks: [{ title: 'Book hair and make-up for the bridal party', due_date: '2027-03-01' }, { title: 'Allocate rooms for the bridal party', due_date: null }] }] }),
}))

const renderPage = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <AuthContext.Provider value={{ user: { id: 1, role: 'owner' }, isAuthenticated: true }}>
      <MemoryRouter><SearchProvider><AdminTeam /></SearchProvider></MemoryRouter>
    </AuthContext.Provider>
  </QueryClientProvider>,
)

describe('Wedding team page', () => {
  it('lists people by role group and shows the suggestion it raised', async () => {
    renderPage()
    expect(screen.getByRole('heading', { name: /Bridal Party/ })).toBeInTheDocument()
    expect(screen.getByText('Akinyi Achieng')).toBeInTheDocument()
    expect(screen.getByText(/Reception/)).toBeInTheDocument()
    expect(screen.getByText('Your bridal party is on the team')).toBeInTheDocument()

    // One line on the page; its dialog says which to-dos it would add.
    fireEvent.click(screen.getByRole('button', { name: 'See the suggestion' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Add these 2 to-dos' }))
    await waitFor(() => expect(accept).toHaveBeenCalledWith(9))
  })

  it('adds a whole guest group to the bridal party on one side', async () => {
    renderPage()
    fireEvent.click(screen.getAllByRole('button', { name: /Add to the team/ })[0])
    fireEvent.change(await screen.findByLabelText('Side'), { target: { value: 'groom' } })
    fireEvent.change(screen.getByLabelText('Everyone in a guest group'), { target: { value: 'Bridal Party' } })
    fireEvent.click(screen.getByLabelText(/Uncle Tom/))
    fireEvent.click(screen.getAllByRole('button', { name: 'Add to the team' }).at(-1))

    await waitFor(() => expect(add).toHaveBeenCalledWith({
      role: 'bridal_party', side: 'groom', title: null, event_id: null, notes: null, guest_ids: [23], group: 'Bridal Party',
    }))
  })

  it('shows the key persons sheet', () => {
    renderPage()
    fireEvent.click(screen.getAllByText('Key persons')[0])
    expect(screen.getByText('Glow by Example')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy for WhatsApp' })).toBeInTheDocument()
  })
})

describe('keyPersonsText', () => {
  it('writes one line per person for WhatsApp', () => {
    expect(keyPersonsText(team.key_persons)).toBe('*Key persons*\nMC (Reception): Brian Otieno, 0712000111\nHair and make-up: Glow by Example, 0733000333')
  })
})
