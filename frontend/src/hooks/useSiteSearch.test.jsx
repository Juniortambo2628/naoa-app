import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SiteProvider, SiteNav } from '@okjt/site'
import AuthContext from '../context/AuthContext'
import { storefrontService } from '../services/api'
import { accountPagesFor } from '../config/accountPages'
import { site } from '../site.config'

vi.mock('../services/api', async (original) => ({ ...(await original()), storefrontService: { getAll: vi.fn() } }))

const openSearch = () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthContext.Provider value={{ isAuthenticated: false }}>
        <SiteProvider site={site}><MemoryRouter><SiteNav /></MemoryRouter></SiteProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
  expect(storefrontService.getAll).not.toHaveBeenCalled() // nothing is fetched until someone searches
  fireEvent.click(screen.getAllByRole('button', { name: 'Search' })[0])
  return screen.getByRole('combobox')
}
const type = (box, value) => fireEvent.change(box, { target: { value } })
const link = (name) => screen.getAllByRole('option', { name })[0].getAttribute('href')

describe('the top bar’s search', () => {
  beforeEach(() => vi.clearAllMocks())

  it('finds a community by its name or one of its ceremonies, a feature, a question and pricing', () => {
    storefrontService.getAll.mockReturnValue(new Promise(() => {}))
    const box = openSearch()
    type(box, 'ngurario')
    expect(link(/^Kikuyu/)).toBe('/traditions/kikuyu')
    type(box, 'who can see our wedding')
    expect(link(/^Who can see our wedding website/)).toBe('/#faq')
    type(box, 'plan it with naoa')
    expect(link(/^Plan it with Naoa/)).toBe('/features#traditions')
    type(box, 'cost')
    expect(link(/^Pricing/)).toBe('/#pricing')
  })

  it('finds published vendors, and offers the directory only when there are some', async () => {
    storefrontService.getAll.mockResolvedValue({ data: { data: [{ slug: 'example-tents', name: 'Example Tents', categories: ['decor'], town: 'Naivasha', county: 'Nakuru' }] } })
    const box = openSearch()
    type(box, 'nakuru')
    await waitFor(() => expect(link(/^Example Tents/)).toBe('/vendors/example-tents'))
    type(box, 'vendors and venues')
    expect(link(/^Vendors and venues/)).toBe('/vendors')
  })

  it('still works when the vendors can’t load', async () => {
    storefrontService.getAll.mockRejectedValue(new Error('down'))
    const box = openSearch()
    await waitFor(() => expect(storefrontService.getAll).toHaveBeenCalled())
    type(box, 'vendors and venues')
    expect(screen.queryByRole('option', { name: /^Vendors and venues/ })).not.toBeInTheDocument()
    type(box, 'luo')
    expect(link(/^Luo/)).toBe('/traditions/luo')
  })
})

describe('the account menu’s pages, which the dashboard’s search finds', () => {
  const pages = (who) => accountPagesFor(who).map((page) => page.label)

  it('are the ones someone may open, and no others', () => {
    expect(pages({ role: 'editor', isStaff: false })).toEqual(['Users', 'Settings'])
    expect(pages({ role: 'owner', isStaff: false })).toEqual(['Users', 'Settings', 'Privacy'])
    expect(pages({ role: 'owner', isStaff: true })).toEqual(['Users', 'Settings', 'Privacy', 'Backups'])
  })
})
