import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import Console from './Console'

const wedding = { id: 7, name: 'Amina & Tom', slug: 'amina-tom', status: 'active', published: true, event_date: '2027-06-12', counts: { guests: 120, collaborators: 3, gallery_items: 9 }, account: { id: 1, name: 'Amina', type: 'couple' } }

const account = { id: 1, name: 'Zawadi Events', type: 'planner', plan: 'planner', current_plan: 'planner', plan_expires_at: null, weddings_count: 1, owner_email: 'zawadi@events.example', created_at: '2026-12-01' }

vi.mock('../../services/api', () => ({
  consoleService: {
    getOverview: vi.fn(() => Promise.resolve({ data: { accounts: 12, accounts_by_type: { couple: 10, planner: 2 }, weddings: 15, weddings_by_status: { active: 14, suspended: 1 }, published: 11, new_weddings_30d: 4, paying_accounts: 6, revenue: { KES: 59400 }, revenue_30d: { KES: 9900 }, billing_enabled: true } })),
    getWeddings: vi.fn(() => Promise.resolve({ data: { data: [wedding], meta: { current_page: 1, last_page: 1, total: 1 } } })),
    getAccounts: vi.fn(() => Promise.resolve({ data: { data: [account], meta: { current_page: 1, last_page: 1, total: 1 } } })),
    getAccount: vi.fn(() => Promise.resolve({ data: { ...account, owners: [{ name: 'Zawadi', email: 'zawadi@events.example' }], weddings: [wedding], payments: [] } })),
    getAudit: vi.fn(() => Promise.resolve({ data: { data: [], meta: { current_page: 1, last_page: 2, total: 60 } } })),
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

// The panel is there twice, once for each width; either opens the section.
const openSection = (name) => fireEvent.click(screen.getAllByRole('button', { name })[0])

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
    openSection('Weddings')
    fireEvent.click(await screen.findByRole('button', { name: /^Amina & Tom/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }))

    const submit = screen.getByRole('button', { name: 'Delete wedding' })
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Couple asked' } })
    expect(submit).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/to confirm/), { target: { value: 'amina-tom' } })
    expect(submit).toBeEnabled()
    fireEvent.click(submit)

    await waitFor(() => expect(consoleService.deleteWedding).toHaveBeenCalledWith(7, { reason: 'Couple asked', confirm: 'amina-tom' }))
  })

  it('offers a wedding’s actions only once it is picked', async () => {
    renderAs({ is_superadmin: true })
    openSection('Weddings')
    const row = await screen.findByRole('button', { name: /^Amina & Tom/ })
    expect(screen.queryByRole('button', { name: 'Suspend' })).not.toBeInTheDocument()
    fireEvent.click(row)
    expect(await screen.findByRole('button', { name: 'Suspend' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reactivate' })).not.toBeInTheDocument()
  })

  it('suspends a wedding from its account, then comes back to the account', async () => {
    const { consoleService } = await import('../../services/api')
    renderAs({ is_superadmin: true })
    openSection('Accounts')
    fireEvent.click(await screen.findByRole('button', { name: /^Zawadi Events/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Open Account' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Amina & Tom' }))
    fireEvent.click(screen.getByRole('button', { name: 'Suspend' }))
    fireEvent.change(await screen.findByLabelText(/Reason/), { target: { value: 'Asked to pause' } })
    fireEvent.submit(document.getElementById('console-reason'))

    await waitFor(() => expect(consoleService.setWeddingStatus).toHaveBeenCalledWith(7, { status: 'suspended', reason: 'Asked to pause' }))
    expect(await screen.findByText(/Owners: Zawadi/)).toBeInTheDocument()
  })

  it('counts the audit log’s pages by its own size', async () => {
    renderAs({ is_superadmin: true })
    openSection('Audit Log')
    expect(await screen.findByRole('button', { name: 'Page 2' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Page 3' })).not.toBeInTheDocument()
  })

  it('leaves the dashboard’s colours behind when it closes', () => {
    const { unmount } = renderAs({ is_superadmin: true })
    expect(document.documentElement).toHaveClass('admin-theme')
    unmount()
    expect(document.documentElement).not.toHaveClass('admin-theme')
  })
})
