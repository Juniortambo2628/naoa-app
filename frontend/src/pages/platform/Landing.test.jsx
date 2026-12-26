import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import Landing from './Landing'
import { SiteProvider } from '@okjt/site'
import { site } from '../../site.config'

vi.mock('../../services/api', () => ({ billingService: { getPlans: vi.fn(() => Promise.reject(new Error('offline'))) } }))

const renderAs = (auth) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AuthContext.Provider value={auth}>
      <SiteProvider site={site}><MemoryRouter><Landing /></MemoryRouter></SiteProvider>
    </AuthContext.Provider>
  </QueryClientProvider>,
)

describe('Landing', () => {
  it('shows the plans, each signing up as its own kind of account', () => {
    renderAs({ isAuthenticated: false })
    expect(screen.getByRole('link', { name: /^start as a planner$/i })).toHaveAttribute('href', '/sign-up?as=planner')
    expect(screen.getByRole('link', { name: /^start planning$/i })).toHaveAttribute('href', '/sign-up?as=couple')
    expect(screen.getAllByText('Free trial').length).toBeGreaterThan(0)
    // The trial's limits: guests on both cards, extra weddings only for planners.
    expect(screen.getAllByText('Up to 50 guests')).toHaveLength(2)
    expect(screen.getAllByText('Up to 3 weddings')).toHaveLength(1)
  })

  it('shows prices and the free tier once billing is on', async () => {
    const { billingService } = await import('../../services/api')
    billingService.getPlans.mockResolvedValueOnce({ data: { billing_enabled: true, currency: 'KES', plans: [
      { id: 'free', price: null, period: null, limits: { guests: 50, collaborators: 2, weddings: 1 } },
      { id: 'couple', price: 9900, period: 'one-off', limits: { guests: 500, collaborators: 10, weddings: 1 } },
      { id: 'planner', price: 4900, period: 1, limits: { guests: 500, collaborators: 20, weddings: 20 } },
    ] } })
    renderAs({ isAuthenticated: false })
    expect(await screen.findByText(/9[,.\s]?900 one-off/)).toBeInTheDocument()
    expect(screen.getByText(/a month/)).toBeInTheDocument()
    expect(screen.getByText(/Start free — up to 50 guests/)).toBeInTheDocument()
    expect(screen.getByText('Up to 20 weddings')).toBeInTheDocument()
  })

  it('takes signed-in visitors to their weddings', () => {
    renderAs({ isAuthenticated: true })
    expect(screen.getAllByRole('link', { name: /^your weddings$/i })[0]).toHaveAttribute('href', '/weddings')
    expect(screen.queryByRole('link', { name: /^sign in$/i })).not.toBeInTheDocument()
  })
})
