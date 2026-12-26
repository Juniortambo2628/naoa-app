import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import WeddingSiteGate from './WeddingSiteGate'

vi.mock('../services/api', () => ({ settingService: { getPublic: vi.fn() } }))

const renderSite = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter>
      <Routes>
        <Route element={<WeddingSiteGate />}>
          <Route path="/" element={<p>Amina & Tom’s wedding</p>} />
        </Route>
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>,
)

const refusal = (reason) => Object.assign(new Error('refused'), { response: { status: 404, data: { reason } } })

describe('wedding site gate', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows the site once the API serves it', async () => {
    const { settingService } = await import('../services/api')
    settingService.getPublic.mockResolvedValueOnce({ data: { couple_names: 'Amina & Tom' } })
    renderSite()
    expect(await screen.findByText('Amina & Tom’s wedding')).toBeInTheDocument()
  })

  it('hides an unpublished site from anyone who is not signed in to it', async () => {
    const { settingService } = await import('../services/api')
    settingService.getPublic.mockRejectedValueOnce(refusal('unpublished'))
    renderSite()
    expect(await screen.findByRole('heading', { name: /isn’t published yet/ })).toBeInTheDocument()
    expect(screen.queryByText('Amina & Tom’s wedding')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Sign in to preview/ })).toHaveAttribute('href', '/admin')
    expect(settingService.getPublic).toHaveBeenCalledTimes(1) // a refusal isn't retried
  })
})
