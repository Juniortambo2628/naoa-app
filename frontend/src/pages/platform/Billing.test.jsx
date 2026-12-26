import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import Billing from './Billing'

const billing = {
  account: { id: 1, name: 'Amina Odhiambo', type: 'couple' },
  billing_enabled: true,
  plan: { id: 'free', name: 'Free', expires_at: null },
  limits: { guests: 50, collaborators: 2, weddings: 1 },
  usage: { weddings: 1, per_wedding: [{ id: 1, name: 'Amina & Tom', guests: 50, collaborators: 1 }] },
  available: [{ id: 'couple', name: 'Couple', price: 9900, currency: 'KES', period: 'one-off', limits: { guests: 500, collaborators: 10, weddings: 1 } }],
  receipts: [],
}

vi.mock('../../services/api', () => ({
  billingService: {
    get: vi.fn(() => Promise.resolve({ data: billing })),
    checkout: vi.fn(() => Promise.resolve({ data: { authorization_url: 'https://checkout.paystack.com/abc' } })),
    verify: vi.fn(() => Promise.resolve({ data: { status: 'success', plan_name: 'Couple' } })),
  },
}))

const renderAt = (path = '/billing') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AuthContext.Provider value={{ isAuthenticated: true, loading: false }}>
      <MemoryRouter initialEntries={[path]}><Billing /></MemoryRouter>
    </AuthContext.Provider>
  </QueryClientProvider>,
)

describe('Billing', () => {
  it('shows usage against the plan and sends upgrades to Paystack', async () => {
    const assign = vi.fn()
    Object.defineProperty(window, 'location', { value: { ...window.location, assign }, writable: true })
    renderAt()

    expect(await screen.findByText('50 of 50')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Pay with card or M-Pesa/ }))
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://checkout.paystack.com/abc'))
  })

  it('offers nothing more once a one-off plan is paid, and only planners see a weddings count', async () => {
    const { billingService } = await import('../../services/api')
    billingService.get.mockResolvedValueOnce({ data: { ...billing, plan: { id: 'couple', name: 'Couple', expires_at: null }, limits: { guests: 500, collaborators: 10, weddings: 1 } } })
    renderAt()

    expect(await screen.findByText('50 of 500')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Pay with card/ })).not.toBeInTheDocument()
    expect(screen.queryByText('Weddings')).not.toBeInTheDocument()
  })

  it('confirms the payment when Paystack sends the payer back', async () => {
    const { billingService } = await import('../../services/api')
    renderAt('/billing?trxref=naoa_x&reference=naoa_x')

    expect(await screen.findByText(/your Couple plan is active/)).toBeInTheDocument()
    expect(billingService.verify).toHaveBeenCalledWith('naoa_x')
  })
})
