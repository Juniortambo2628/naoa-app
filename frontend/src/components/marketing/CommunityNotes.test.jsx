import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import AuthContext from '../../context/AuthContext'
import CommunityNotes from './CommunityNotes'
import { traditionBySlug } from '../../config/traditions'
import { contributionService } from '../../services/api'
import { SiteProvider } from '@okjt/site'
import { site } from '../../site.config'

vi.mock('../../services/api', () => ({
  contributionService: { getForTradition: vi.fn(), create: vi.fn(), vote: vi.fn(), flag: vi.fn(), remove: vi.fn() },
}))

const note = (over) => ({
  id: 1, kind: 'addition', body: 'In Alego the jagam hands over the ayie envelopes, not the groom.', stage_key: 'luo:ayie',
  contributor: 'Amina', reviewed: false, upvotes: 4, downvotes: 1, created_at: new Date().toISOString(),
  my_vote: 0, flagged_by_me: false, mine: false, source_url: null, ...over,
})

const luo = traditionBySlug('luo')

function Panel() {
  const [stage, setStage] = useState(null)
  return <CommunityNotes tradition={luo} stage={stage} onStageChange={setStage} />
}

const renderPanel = (auth) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AuthContext.Provider value={{ isAuthenticated: false, ...auth }}>
      <SiteProvider site={site}><MemoryRouter initialEntries={['/traditions/luo']}><Panel /></MemoryRouter></SiteProvider>
    </AuthContext.Provider>
  </QueryClientProvider>,
)

describe('Community notes on a tradition page', () => {
  beforeEach(() => {
    Object.values(contributionService).forEach((fn) => fn.mockReset())
    contributionService.getForTradition.mockResolvedValue({ data: {
      contributions: [
        note(),
        note({ id: 2, stage_key: null, body: 'Across Siaya, most families now hold nyombo and the church wedding the same year.', contributor: 'Brian', reviewed: true, upvotes: 0, downvotes: 0 }),
      ],
      by_stage: { 'luo:ayie': 1 },
    } })
  })

  it('shows notes apart from the guide, with first names, votes and a pointer to the guidelines', async () => {
    renderPanel()
    expect(await screen.findByText(/jagam hands over/)).toBeInTheDocument()
    expect(screen.getByText(/not checked by Naoa/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Community guidelines' })).toHaveAttribute('href', '/community-guidelines')
    expect(screen.getByText(/Amina · contributor/)).toBeInTheDocument()
    expect(screen.getByText('Reviewed by Naoa')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Agree (4)' })).toBeInTheDocument()
  })

  it('filters by step', async () => {
    renderPanel()
    await screen.findByText(/jagam hands over/)
    fireEvent.click(screen.getByRole('button', { name: 'Whole community (1)' }))
    expect(screen.queryByText(/jagam hands over/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Ayie (1)' }))
    expect(screen.getByText(/jagam hands over/)).toBeInTheDocument()
    expect(screen.queryByText(/Across Siaya/)).not.toBeInTheDocument()
  })

  it('asks readers to sign in, and brings them back here', async () => {
    renderPanel()
    await screen.findByText(/jagam hands over/)
    expect(screen.getByRole('link', { name: /Sign in to add what you know or vote/ }))
      .toHaveAttribute('href', `/sign-in?next=${encodeURIComponent('/traditions/luo#community')}`)
  })

  it('lets signed-in readers vote, take a vote back and report', async () => {
    contributionService.vote.mockResolvedValue({ data: {} })
    contributionService.flag.mockResolvedValue({ data: null })
    contributionService.getForTradition.mockResolvedValueOnce({ data: { contributions: [note({ my_vote: 1 })], by_stage: {} } })
    renderPanel({ isAuthenticated: true })
    await screen.findByText(/jagam hands over/)

    fireEvent.click(screen.getByRole('button', { name: 'Agree (4)' }))
    await waitFor(() => expect(contributionService.vote).toHaveBeenCalledWith(1, 0)) // already agreed: takes it back

    fireEvent.click(screen.getByRole('button', { name: /Report/ }))
    fireEvent.change(screen.getByLabelText('Why?'), { target: { value: 'sacred_or_private' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }))
    await waitFor(() => expect(contributionService.flag).toHaveBeenCalledWith(1, 'sacred_or_private'))
  })

  it('doesn’t let people vote on their own note, but lets them remove it', async () => {
    contributionService.getForTradition.mockResolvedValueOnce({ data: { contributions: [note({ mine: true })], by_stage: {} } })
    contributionService.remove.mockResolvedValue({ data: null })
    renderPanel({ isAuthenticated: true })
    await screen.findByText(/jagam hands over/)

    expect(screen.getByRole('button', { name: 'Agree (4)' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: /Remove/ }))
    await waitFor(() => expect(contributionService.remove).toHaveBeenCalledWith(1))
  })

  it('adds a note on a step, after accepting the guidelines', async () => {
    contributionService.create.mockResolvedValue({ data: note({ id: 3 }) })
    renderPanel({ isAuthenticated: true })
    await screen.findByText(/jagam hands over/)

    fireEvent.click(screen.getByRole('button', { name: /Add what you know/ }))
    const form = screen.getByRole('button', { name: 'Add my note' }).closest('form')
    fireEvent.change(within(form).getByLabelText('What is it?'), { target: { value: 'correction' } })
    fireEvent.change(within(form).getByLabelText('About'), { target: { value: 'luo:nyombo' } })
    fireEvent.change(within(form).getByLabelText('Your note'), { target: { value: 'In our clan the nyombo goes to the eldest uncle first.' } })
    fireEvent.click(within(form).getByRole('checkbox'))
    fireEvent.submit(form)

    await waitFor(() => expect(contributionService.create).toHaveBeenCalledWith({
      tradition_slug: 'luo', stage_key: 'luo:nyombo', kind: 'correction',
      body: 'In our clan the nyombo goes to the eldest uncle first.', source_url: null, accept_guidelines: true,
    }))
  })
})
