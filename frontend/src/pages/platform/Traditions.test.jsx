import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import Traditions from './Traditions'
import Tradition from './Tradition'
import { TRADITIONS } from '../../config/traditions'
import { languageByCode } from '../../config/languages'
import { SiteProvider } from '@okjt/site'
import { site } from '../../site.config'

const renderAt = (path) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
  <AuthContext.Provider value={{ isAuthenticated: false }}>
    <SiteProvider site={site}><MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/traditions" element={<Traditions />} />
        <Route path="/traditions/:slug" element={<Tradition />} />
      </Routes>
    </MemoryRouter></SiteProvider>
  </AuthContext.Provider>
  </QueryClientProvider>,
)

describe('traditions knowledge base', () => {
  it('every community has steps, a source and a known language', () => {
    expect(new Set(TRADITIONS.map((t) => t.slug)).size).toBe(TRADITIONS.length)
    for (const t of TRADITIONS) {
      expect(t.stages.length, t.slug).toBeGreaterThan(0)
      expect(t.sources.length, t.slug).toBeGreaterThan(0)
      for (const src of t.sources) expect(src.url, t.slug).toMatch(/^https?:\/\//)
      expect(languageByCode(t.language), t.slug).not.toBeNull()
    }
  })

  it('lists every community and links to its page', () => {
    renderAt('/traditions')
    for (const t of TRADITIONS) {
      expect(screen.getByRole('link', { name: new RegExp(t.summary.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) })).toHaveAttribute('href', `/traditions/${t.slug}`)
    }
    expect(screen.getAllByText(/Marriage Act, 2014/).length).toBeGreaterThan(0)
  })

  it('shows a community’s steps in order with its sources', () => {
    const { container } = renderAt('/traditions/kikuyu')
    expect(screen.getByRole('heading', { level: 1, name: 'Kikuyu marriage traditions' })).toBeInTheDocument()
    const steps = [...container.querySelectorAll('ol h2')].map((h) => h.textContent)
    expect(steps).toEqual(['Kumenya mũciĩ', 'Kũhanda ithigi', 'Ruracio', 'Itara', 'Ngurario'])
    expect(screen.getByRole('link', { name: /Kikuyu Council of Elders/ })).toHaveAttribute('href', expect.stringContaining('kenyans.co.ke'))
  })
})
