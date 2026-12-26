import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import AdminPrivacy from './AdminPrivacy'

const completeErasureRequest = vi.fn(() => Promise.resolve({ data: {} }))
vi.mock('../../services/api', () => ({
  privacyService: { deleteDocumentFiles: vi.fn(() => Promise.resolve({ data: { message: '2 files deleted' } })), completeErasureRequest: (...a) => completeErasureRequest(...a), addErasureRequest: vi.fn() },
  guestService: { export: vi.fn() },
}))
vi.mock('../../hooks/useApiHooks', () => ({
  usePrivacy: () => ({ data: {
    last_event: '2026-12-19', guest_data_deleted_on: '2027-01-18', financial_records_deleted_on: '2032-12-19', guest_data_purged_at: null,
    guest_days: 30, financial_years: 6, erasure_days: 14,
    documents: { with_files: 3, deletable: 2, size: 3 * 1024 * 1024 },
    erasure_requests: [{ id: 7, name: 'Joy Kerubo', email: 'joy@example.com', phone: null, status: 'received', due_at: '2026-12-04T10:00:00Z', guest: { id: 4, name: 'Joy Kerubo' }, details: 'Please remove me' }],
  }, isLoading: false, refetch: vi.fn() }),
}))

const openView = (name) => fireEvent.click(within(screen.getByRole('complementary')).getByRole('button', { name }))

const renderPage = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <AuthContext.Provider value={{ user: { id: 1, role: 'owner' }, isAuthenticated: true }}>
      <MemoryRouter><AdminPrivacy /></MemoryRouter>
    </AuthContext.Provider>
  </QueryClientProvider>,
)

describe('Privacy page', () => {
  it('shows when guest details are cleared, what stays, and what can be deleted', () => {
    renderPage()
    expect(screen.getAllByText(/18 January 2027|January 18, 2027/).length).toBeGreaterThan(0)
    expect(screen.getByText(/19 December 2032|December 19, 2032/, { selector: 'li' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Download the guest list' })).toBeInTheDocument()

    openView(/Uploaded bills/)
    expect(screen.getByText(/3 files kept \(3.0 MB\); 2 checked and ready to delete/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete the checked files' })).toBeInTheDocument()

    openView(/Requests to delete/)
    expect(screen.getByText(/Deal with it by (4 December 2026|December 4, 2026)/)).toBeInTheDocument()
  })

  it('declining a request needs a reason', async () => {
    renderPage()
    openView(/Requests to delete/)
    // Its actions are on the bar once the request is picked.
    expect(screen.queryByRole('button', { name: 'Decline' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Joy Kerubo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }))
    fireEvent.change(await screen.findByLabelText(/Reason/), { target: { value: 'We hold nothing about them.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Decline the request' }))
    await waitFor(() => expect(completeErasureRequest).toHaveBeenCalledWith(7, { action: 'decline', outcome: 'We hold nothing about them.' }))
  })
})
