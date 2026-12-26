import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import SiteImages from './SiteImages'
import { consoleService } from '../../services/api'
import { PHOTOS } from '../../config/marketing'
import { PLACEMENTS, placementByKey } from '../../config/placements'

const upload = { ref: 'upload-3', url: '/storage/site-media/a.webp', small_url: '/storage/site-media/a-sm.webp', alt: 'Our couple at Naivasha', width: 2000, height: 1333, used_in: [] }

vi.mock('../../services/api', () => ({
  consoleService: {
    getSiteMedia: vi.fn(() => Promise.resolve({ data: { media: [upload], placements: { footer: ['dance-2'] } } })),
    setSitePlacement: vi.fn(() => Promise.resolve({ data: {} })),
    resetSitePlacement: vi.fn(() => Promise.resolve({ data: {} })),
  },
  sitePhotoService: { get: vi.fn(() => Promise.resolve({ data: { placements: {}, media: {} } })) },
}))

const renderTab = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><SiteImages /></QueryClientProvider>,
)

describe('site photo places', () => {
  it('each has a default picture that exists, and a unique key', () => {
    expect(new Set(PLACEMENTS.map((p) => p.key)).size).toBe(PLACEMENTS.length)
    for (const p of PLACEMENTS) {
      for (const key of [p.default].flat()) expect(PHOTOS, `${p.key}: ${key}`).toHaveProperty([key])
    }
  })
})

describe('Site images (console)', () => {
  it('shows each place, marks changed ones, and puts one back to its default', async () => {
    renderTab()
    const footer = (await screen.findByText(/banner above the footer/)).closest('li')
    expect(within(footer).getByText('Changed')).toBeInTheDocument()
    fireEvent.click(within(footer).getByRole('button', { name: /Reset/ }))
    await waitFor(() => expect(consoleService.resetSitePlacement).toHaveBeenCalledWith('footer'))
    expect(screen.getByDisplayValue('Our couple at Naivasha')).toBeInTheDocument()
  })

  it('swaps a hero for pictures picked from the gallery, in order', async () => {
    renderTab()
    fireEvent.click(await screen.findByRole('button', { name: 'Features' }))
    const hero = screen.getByText('Hero background').closest('li')
    fireEvent.click(within(hero).getByRole('button', { name: 'Change' }))

    const dialog = screen.getByRole('dialog', { name: /Hero background/ })
    // the current default is chosen; replace it with an upload then a built-in photo
    fireEvent.click(within(dialog).getByRole('button', { name: /Built-in photos/ }))
    fireEvent.click(within(dialog).getByRole('button', { name: new RegExp(PHOTOS[placementByKey.featuresHero.default]) }))
    fireEvent.click(within(dialog).getByRole('button', { name: /Your uploads/ }))
    fireEvent.click(within(dialog).getByRole('button', { name: /Our couple at Naivasha/ }))
    fireEvent.click(within(dialog).getByRole('button', { name: /Built-in photos/ }))
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Search pictures' }), { target: { value: 'couple-2' } })
    fireEvent.click(within(dialog).getByRole('button', { name: new RegExp(PHOTOS['couple-2']) }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Use These' }))

    await waitFor(() => expect(consoleService.setSitePlacement).toHaveBeenCalledWith('featuresHero', ['upload-3', 'couple-2']))
  })

  it('takes only one picture for a single-picture place', async () => {
    renderTab()
    fireEvent.click(await screen.findByRole('button', { name: 'Everywhere' }))
    fireEvent.click(within(screen.getByText(/banner above the footer/).closest('li')).getByRole('button', { name: 'Change' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: /Our couple at Naivasha/ }))
    fireEvent.click(within(dialog).getByRole('button', { name: /Built-in photos/ }))
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Search pictures' }), { target: { value: 'guests-1' } })
    fireEvent.click(within(dialog).getByRole('button', { name: new RegExp(PHOTOS['guests-1']) }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Use These' }))
    await waitFor(() => expect(consoleService.setSitePlacement).toHaveBeenCalledWith('footer', ['guests-1']))
  })
})
