import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import Console from './Console'

const wedding = { id: 7, name: 'Amina & Tom', slug: 'amina-tom', status: 'active', published: true, event_date: '2027-06-12', counts: { guests: 120, collaborators: 3, gallery_items: 9 }, account: { id: 1, name: 'Amina', type: 'couple' } }

vi.mock('../../services/api', () => ({
  consoleService: {
    getOverview: vi.fn(() => Promise.resolve({ data: { accounts: 12, accounts_by_type: { couple: 10, planner: 2 }, weddings: 15, weddings_by_status: { active: 14, suspended: 1 }, published: 11, new_weddings_30d: 4, paying_accounts: 6, revenue: { KES: 59400 }, revenue_30d: { KES: 9900 }, billing_enabled: true } })),
    getWeddings: vi.fn(() => Promise.resolve({ data: { data: [wedding], meta: { current_page: 1, last_page: 1, total: 1 } } })),
    deleteWedding: vi.fn(() => Promise.resolve({ data: {} })),
    setWeddingStatus: vi.fn(() => Promise.resolve({ data: {} })),
  },
}))

const renderAs = (user) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AuthContext.Provider value={{ isAuthenticated: true, loading: false, user }}>
      <MemoryRouter><Console /></MemoryRouter>
    </AuthContext.Provider>
  </QueryClientProvider>,
)

describe('Console', () => {
  it('is for Naoa staff only', () => {
    renderAs({ is_superadmin: false })
    expect(screen.getByText('The console is for Naoa staff.')).toBeInTheDocument()
  })

  it('shows the overview counts', async () => {
    renderAs({ is_superadmin: true })
    expect(await screen.findByText('12')).toBeInTheDocument()
    expect(screen.getByText(/KES 59,?400/)).toBeInTheDocument()
    expect(screen.getByText('10 couple · 2 planner')).toBeInTheDocument()
  })

  it('deletes a wedding only once its address is typed and a reason given', async () => {
    const { consoleService } = await import('../../services/api')
    renderAs({ is_superadmin: true })
    fireEvent.click(screen.getByRole('button', { name: 'Weddings' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }))

    const submit = screen.getByRole('button', { name: 'Delete wedding' })
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Couple asked' } })
    expect(submit).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/to confirm/), { target: { value: 'amina-tom' } })
    expect(submit).toBeEnabled()
    fireEvent.click(submit)

    await waitFor(() => expect(consoleService.deleteWedding).toHaveBeenCalledWith(7, { reason: 'Couple asked', confirm: 'amina-tom' }))
  })
})
