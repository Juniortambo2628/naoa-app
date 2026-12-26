import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import Contributions from './Contributions'
import { consoleService } from '../../services/api'

vi.mock('react-hot-toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('../../services/api', () => ({
  consoleService: { getContributions: vi.fn(), moderateContribution: vi.fn() },
}))

const hidden = {
  id: 5, status: 'hidden', tradition_slug: 'luo', stage_key: 'luo:ayie', community_name: null,
  body: 'Something that should not be public.', source_url: null, upvotes: 1, downvotes: 3,
  created_at: '2026-10-20T10:00:00Z', display_name: 'Amina', user: { name: 'Amina Wanjiru', email: 'amina@example.com' },
  flags: [{ id: 1, reason: 'sacred_or_private', note: 'This is for the elders only' }],
  moderation_note: 'Hidden automatically after 3 flags; waiting for review.',
}

const renderTab = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Contributions /></QueryClientProvider>,
)

describe('Console: community notes', () => {
  beforeEach(() => {
    consoleService.getContributions.mockResolvedValue({ data: {
      counts: { all: 3, visible: 1, hidden: 1, promoted: 1, flagged: 1 },
      contributions: { data: [hidden], current_page: 1, last_page: 1 },
    } })
    consoleService.moderateContribution.mockResolvedValue({ data: {} })
  })

  it('shows reported notes first, hidden ones included, with who wrote and reported them', async () => {
    renderTab()
    expect(await screen.findByText('Something that should not be public.')).toBeInTheDocument()
    expect(consoleService.getContributions).toHaveBeenCalledWith({ status: 'flagged', q: undefined, page: 1 })
    expect(screen.getByText('Luo · Ayie')).toBeInTheDocument()
    expect(screen.getByText(/Amina Wanjiru \(amina@example.com\)/)).toBeInTheDocument()
    expect(screen.getByText(/Sacred or private — “This is for the elders only”/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hidden (1)' })).toBeInTheDocument()
  })

  it('shows a note again, or marks it reviewed, with a note for the log', async () => {
    renderTab()
    await screen.findByText('Something that should not be public.')
    fireEvent.change(screen.getByLabelText('Moderation note for #5'), { target: { value: 'Checked with Luo Council of Elders' } })
    fireEvent.click(screen.getByRole('button', { name: 'Mark reviewed' }))
    await waitFor(() => expect(consoleService.moderateContribution).toHaveBeenCalledWith(5, { status: 'promoted', note: 'Checked with Luo Council of Elders' }))

    // The buttons are off until the first change has finished.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Show again' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Show again' }))
    await waitFor(() => expect(consoleService.moderateContribution).toHaveBeenLastCalledWith(5, { status: 'visible', note: null }))
  })
})
