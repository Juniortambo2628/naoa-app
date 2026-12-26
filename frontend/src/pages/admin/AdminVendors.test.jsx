import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import { SearchProvider } from '@okjt/dashboard'
import AdminVendors from './AdminVendors'

const storefront = {
  id: 1, slug: 'amani-gardens', name: 'Amani Gardens', town: 'Limuru', county: 'Kiambu', is_venue: true, categories: ['venue'],
  starting_price: 250000, max_capacity: 400, photo: null, badges: [{ check: 'kra_pin_format', label: 'KRA PIN format checked, 12 Nov 2026' }],
  description: 'Gardens.', services: [{ id: 5, category: 'venue', name: 'Garden wedding', price_type: 'from', price: 250000, inclusions: ['Garden hire'], packages: [], extras: [] }],
  spaces: [{ id: 7, name: 'Main Garden', setting: 'outdoor', capacity: { seated: 300 }, fee: 250000, mandatory_extras: [{ label: 'Security', price: 12000 }] }],
  room_types: [], photos: [],
  terms: { id: 3, version: 1, payment_stages: [{ label: 'Deposit', percent: 30, due_rule: 'on_signing' }], refund_note: 'Deposit not refundable.', cancellation_by_client: [], house_rules: { music_off_by: '22:00' } },
}
const book = vi.fn(() => Promise.resolve({ data: { data: { id: 1 } } }))
vi.mock('../../services/api', () => ({
  storefrontService: { getAll: vi.fn(() => Promise.resolve({ data: { data: [storefront] } })), get: vi.fn(() => Promise.resolve({ data: { data: storefront } })) },
  bookingService: { book: (...a) => book(...a), decline: vi.fn(), cancel: vi.fn(), downloadAgreement: vi.fn(), getRefund: vi.fn() },
}))
vi.mock('../../hooks/useApiHooks', () => ({
  useBookings: () => ({ data: { data: [] }, isLoading: false, refetch: vi.fn() }),
  useRunSheet: () => ({ data: { events: [{ id: 2, name: 'Reception', event_date: '2027-05-10', is_main: true }] } }),
}))

const renderPage = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <AuthContext.Provider value={{ user: { id: 1, role: 'owner' }, isAuthenticated: true }}>
      <MemoryRouter><SearchProvider><AdminVendors /></SearchProvider></MemoryRouter>
    </AuthContext.Provider>
  </QueryClientProvider>,
)

describe('Vendors page', () => {
  beforeEach(() => { localStorage.clear(); book.mockClear() })

  it('books only after the terms are accepted, with the price from the space', async () => {
    renderPage()
    expect(screen.getByText(/No bookings yet/)).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: /Find vendors/ })[0])
    fireEvent.click(await screen.findByRole('button', { name: /Amani Gardens/ }))
    fireEvent.click(await screen.findByRole('button', { name: /Book Amani Gardens/ }))

    fireEvent.click(await screen.findByRole('button', { name: 'Accept the terms and book' }))
    expect(await screen.findByRole('button', { name: 'Read the terms and tick that you accept them' })).toBeInTheDocument()
    expect(book).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Read the terms and tick that you accept them' }))
    expect(screen.getByText('Music must stop by 22:00.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox', { name: /accept them for this booking/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Accept the terms and book' }))
    await waitFor(() => expect(book).toHaveBeenCalledWith('amani-gardens', expect.objectContaining({
      terms_id: 3, accept: true, service_id: 5, space_id: 7, event_id: 2, delivery_date: '2027-05-10', price: null,
    })))
  })
})
