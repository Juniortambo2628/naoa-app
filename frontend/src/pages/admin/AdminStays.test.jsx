import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import { SearchProvider } from '@okjt/dashboard'
import AdminStays from './AdminStays'
import { roomListText } from '../../config/stays'

const add = vi.fn(() => Promise.resolve({ data: { added: 2 } }))
vi.mock('../../services/api', () => ({
  stayService: { add: (...a) => add(...a), update: vi.fn(), remove: vi.fn(), getRoomList: vi.fn(), downloadRoomList: vi.fn() },
  suggestionService: { accept: vi.fn(), dismiss: vi.fn() },
}))
const stay = (id, name, room, extra = {}) => ({ id, guest: { id: id + 100, name }, property: 'Lake Resort', room, room_type: 'Triple', meal_plan: 'BB', check_in: '2026-12-11', check_out: '2026-12-13', nights: 2, payer: 'couple', rate_per_night: 12000, notes: null, ...extra })
vi.mock('../../hooks/useApiHooks', () => ({
  useGuestStays: () => ({ data: {
    stays: [stay(1, 'Akinyi Achieng', 'Room 2'), stay(2, 'Joy Kerubo', 'Room 2'), stay(3, 'Mary Wanjiru', 'Room 5', { payer: 'family', room_type: null, meal_plan: 'HB' })],
    properties: [{ property: 'Lake Resort', guests: 3, rooms: 2, couple_cost: 24000 }],
    reported: [{ guest: { id: 9, name: 'Uncle Tom' }, hotel: 'Sarova Stanley', check_in: '2026-12-10', check_out: null }],
    meal_plans: {},
  }, isLoading: false, refetch: vi.fn() }),
  useGuests: () => ({ data: [{ id: 101, name: 'Akinyi Achieng' }, { id: 104, name: 'Wanjiku Mwangi' }] }),
  useSuggestions: () => ({ data: [] }),
}))

const renderPage = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <AuthContext.Provider value={{ user: { id: 1, role: 'owner' }, isAuthenticated: true }}>
      <MemoryRouter><SearchProvider><AdminStays /></SearchProvider></MemoryRouter>
    </AuthContext.Provider>
  </QueryClientProvider>,
)

describe('Guest stays page', () => {
  it('groups guests sharing a room and shows what guests reported', () => {
    renderPage()
    expect(screen.getByRole('heading', { name: 'Lake Resort' })).toBeInTheDocument()
    expect(screen.getAllByText(/Room 2/)).toHaveLength(1)
    expect(screen.getByText('Akinyi Achieng')).toBeInTheDocument()
    expect(screen.getByText('Joy Kerubo')).toBeInTheDocument()
    expect(screen.getByText(/Paid by family/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'See who' }))
    expect(screen.getByText(/Uncle Tom: Sarova Stanley/)).toBeInTheDocument()
  })

  it('adds two guests to one room through the sections, checking the dates first', async () => {
    renderPage()
    fireEvent.click(screen.getAllByRole('button', { name: /Add a stay/ })[0])
    fireEvent.click(await screen.findByRole('checkbox', { name: /Akinyi Achieng/ }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Wanjiku Mwangi/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    fireEvent.change(screen.getByPlaceholderText(/Room 2/), { target: { value: 'Room 7' } })
    const dates = document.querySelectorAll('input[type=date]')
    fireEvent.change(dates[0], { target: { value: '2026-12-13' } })
    fireEvent.change(dates[1], { target: { value: '2026-12-11' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save the stay' }))
    expect(await screen.findByRole('button', { name: 'Check-out must be after check-in' })).toBeInTheDocument()
    expect(add).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Check-out must be after check-in' }))
    fireEvent.change(document.querySelectorAll('input[type=date]')[1], { target: { value: '2026-12-15' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save the stay' }))
    await waitFor(() => expect(add).toHaveBeenCalledWith(expect.objectContaining({
      property: 'Lake Resort', room: 'Room 7', check_in: '2026-12-13', check_out: '2026-12-15', payer: 'couple', guest_ids: [101, 104],
    })))
  })
})

describe('roomListText', () => {
  it('writes one line per room for WhatsApp', () => {
    const text = roomListText('Lake Resort', [{ room: 'Room 2', guests: ['Akinyi Achieng', 'Joy Kerubo'], room_type: 'Triple', meal_plan: 'BB', check_in: '2026-12-11', check_out: '2026-12-13', nights: 2, payer: 'couple' }])
    expect(text.split('\n')[0]).toBe('*Room list: Lake Resort*')
    expect(text).toMatch(/^Room 2: Akinyi Achieng, Joy Kerubo — Triple · BB · .+ \(2 nights\) · paid by the couple$/m)
  })
})
