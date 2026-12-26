import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import Tradition from '../../pages/platform/Tradition'
import { SiteProvider } from '@okjt/site'
import { site } from '../../site.config'

// A community as it will look once its research is in: elements with citations, one step marked essential.
vi.mock('../../config/traditions', async (importOriginal) => {
  const actual = await importOriginal()
  const withLegal = (t) => (t.slug !== 'luo' ? t : {
    ...t,
    essentialElements: [
      { text: 'Both families consent to the marriage', citation: 'Test v Example [2020] KEHC 1 (KLR)', url: 'https://new.kenyalaw.org/akn/ke/judgment/kehc/2020/1' },
      { text: 'Some bride wealth is paid', citation: 'Test v Example [2020] KEHC 1 (KLR)' },
    ],
    stages: t.stages.map((s) => {
      if (s.key === 'luo:nyombo') return { ...s, essential: true }
      if (s.key === 'luo:meko') return { ...s, confirmed: false }
      if (s.key === 'luo:ayie') return { ...s, points: [s.points[0], { text: 'A sheep may be slaughtered', confirmed: false }] }
      return s
    }),
    goodToKnow: [{ text: 'Fish is always on the menu', confirmed: false }, ...t.goodToKnow],
  })
  const TRADITIONS = actual.TRADITIONS.map(withLegal)
  return { ...actual, TRADITIONS, traditionBySlug: (slug) => TRADITIONS.find((t) => t.slug === slug) || null }
})
vi.mock('../../services/api', async (importOriginal) => ({ ...(await importOriginal()), contributionService: { getForTradition: vi.fn(() => Promise.resolve({ data: { contributions: [], by_stage: {} } })) } }))

const renderLuo = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <AuthContext.Provider value={{ isAuthenticated: false }}>
      <SiteProvider site={site}><MemoryRouter initialEntries={['/traditions/luo']}>
        <Routes><Route path="/traditions/:slug" element={<Tradition />} /></Routes>
      </MemoryRouter></SiteProvider>
    </AuthContext.Provider>
  </QueryClientProvider>,
)

describe('What makes it a marriage', () => {
  it('lists the elements courts have required, each with its judgment, apart from the ceremony', () => {
    renderLuo()
    const section = screen.getByRole('region', { name: 'What makes it a marriage' })
    expect(within(section).getByText('Both families consent to the marriage')).toBeInTheDocument()
    expect(within(section).getByRole('link', { name: /Test v Example/ })).toHaveAttribute('href', 'https://new.kenyalaw.org/akn/ke/judgment/kehc/2020/1')
    expect(within(section).getByText(/law doesn’t require them/)).toBeInTheDocument()
  })

  it('marks what research hasn’t confirmed yet — a whole step, a point or a tip', () => {
    renderLuo()
    const meko = screen.getByRole('heading', { name: 'Meko' }).closest('article')
    expect(within(meko).getByText('Not yet confirmed')).toBeInTheDocument()
    const ayie = screen.getByRole('heading', { name: 'Ayie' }).closest('article')
    expect(within(ayie).getByText('A sheep may be slaughtered').closest('li')).toHaveTextContent('Unconfirmed')
    expect(within(ayie).queryByText('Not yet confirmed')).not.toBeInTheDocument()
    expect(screen.getByText('Fish is always on the menu').closest('li')).toHaveTextContent('Unconfirmed')
  })

  it('marks the essential step', () => {
    renderLuo()
    const nyombo = screen.getByRole('heading', { name: 'Nyombo (keny)' }).closest('article')
    expect(within(nyombo).getByText('Required for a valid marriage')).toBeInTheDocument()
    const ayie = screen.getByRole('heading', { name: 'Ayie' }).closest('article')
    expect(within(ayie).queryByText('Required for a valid marriage')).not.toBeInTheDocument()
  })
})
