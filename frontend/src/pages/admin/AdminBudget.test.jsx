import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SearchProvider } from '@okjt/dashboard'
import AdminBudget from './AdminBudget'
import { formatMoney } from '../../config/budget'

const budget = {
  currency: 'KES',
  items: [
    { id: 1, name: 'Venue hire', category: 'venue', vendor: 'Garden Pavilion', estimated: 300000, actual: 350000, cost: 350000, paid: 100000, balance: 250000, due_date: '2026-11-01', payments: [{ id: 9, amount: 100000, paid_on: '2026-08-01', method: 'mpesa', reference: 'QX12AB' }] },
    { id: 2, name: 'Ruracio goats and gifts', category: 'traditional', estimated: 200000, actual: null, cost: 200000, paid: 0, balance: 200000, due_date: null, payments: [] },
  ],
  summary: {
    totals: { budget: 1000000, estimated: 500000, committed: 550000, paid: 100000, balance: 450000, remaining: 450000 },
    by_category: [{ category: 'venue', estimated: 300000, cost: 350000, paid: 100000, count: 1 }, { category: 'traditional', estimated: 200000, cost: 200000, paid: 0, count: 1 }],
    monthly: [{ month: '2026-08', paid: 100000, cumulative: 100000 }],
    overdue: [],
    upcoming: [{ id: 1, name: 'Venue hire', vendor: 'Garden Pavilion', due_date: '2026-11-01', balance: 250000 }],
    insights: [{ tone: 'warning', title: 'Venue hire is over its estimate', text: 'It costs KES 50,000 (17%) more than you planned.' }],
  },
}
vi.mock('../../hooks/useApiHooks', () => ({ useBudget: () => ({ data: budget, isLoading: false, refetch: vi.fn() }) }))

const renderPage = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter><SearchProvider><AdminBudget /></SearchProvider></MemoryRouter>
  </QueryClientProvider>,
)

describe('Budget page', () => {
  it('shows the totals and the insights', () => {
    renderPage()
    expect(screen.getAllByText('KES 1M').length).toBeGreaterThan(0)
    // What to worry about shows at once; the rest of the insights are a tab away.
    expect(screen.getByText(/Venue hire is over its estimate/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'Insights' }))
    expect(screen.getByText('Venue hire is over its estimate')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /^Budget:/ })).not.toBeInTheDocument()
  })

  it('draws what is left and where the money is planned to go', () => {
    renderPage()
    expect(screen.getByRole('img', { name: /^Paid, still to pay and left: .*KES 100K to KES 450K/ })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /^Planned for each category: 2 points, KES 200K to KES 350K/ })).toBeInTheDocument()
  })

  it('lists budget lines by category with their payments, and what is due', async () => {
    renderPage()
    const panel = screen.getByRole('complementary', { name: 'Budget' })
    fireEvent.click(within(panel).getByRole('button', { name: /Budget lines/ }))
    expect(screen.getByRole('heading', { name: 'Traditional ceremony' })).toBeInTheDocument()
    expect(screen.getByText('KES 250,000 to pay')).toBeInTheDocument()
    // Picking a line puts its actions on the bar; its details are a dialog.
    fireEvent.click(screen.getByRole('button', { name: 'Venue hire' }))
    expect(screen.getByRole('button', { name: 'Record a payment' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Details of Venue hire' }))
    const dialog = await screen.findByRole('dialog', { name: 'Venue hire' })
    expect(within(dialog).getByText(/QX12AB/)).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: /Close/ }))

    fireEvent.click(within(panel).getByRole('button', { name: /Payments/ }))
    expect(screen.getByRole('radio', { name: 'Next 30 Days' })).toBeChecked()
    fireEvent.click(screen.getByRole('radio', { name: 'Every Payment' }))
    expect(screen.getByText(/QX12AB/)).toBeInTheDocument()
  })

  it('formats money without cents', () => {
    expect(formatMoney(1234.6, 'KES')).toBe('KES 1,235')
    expect(formatMoney(null)).toBe('—')
  })
})
