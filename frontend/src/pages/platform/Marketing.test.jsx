import { existsSync } from 'node:fs'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import Features from './Features'
import Journey from './Journey'
import { COUPLE_JOURNEY, PLANNER_JOURNEY } from '../../config/journeys'
import { FEATURE_GROUPS, MEDIA, PHOTOS, PLACES, featureGroup, photoUrl, traditionPhotos } from '../../config/marketing'
import { TRADITIONS } from '../../config/traditions'
import { SiteProvider } from '@okjt/site'
import { site } from '../../site.config'

vi.mock('../../services/api', () => ({ billingService: { getPlans: vi.fn(() => Promise.reject(new Error('offline'))) } }))

const renderPage = (page, auth = { isAuthenticated: false }) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AuthContext.Provider value={auth}>
      <SiteProvider site={site}><MemoryRouter>{page}</MemoryRouter></SiteProvider>
    </AuthContext.Provider>
  </QueryClientProvider>,
)

describe('Features', () => {
  it('has a section for every feature group, each linked from the sticky nav', () => {
    renderPage(<Features />)
    const nav = screen.getByRole('navigation', { name: 'Feature areas' })
    for (const group of FEATURE_GROUPS) {
      expect(nav.querySelector(`a[href="#${group.id}"]`)).not.toBeNull()
      expect(document.getElementById(group.id)).not.toBeNull()
    }
  })
})

describe('Journey', () => {
  it.each([COUPLE_JOURNEY, PLANNER_JOURNEY])('$id: every chapter renders and signs up as the right account', (journey) => {
    renderPage(<Journey journey={journey} />)
    for (const chapter of journey.chapters) expect(document.getElementById(chapter.id)).not.toBeNull()
    expect(screen.getAllByRole('link', { name: new RegExp(`^${journey.cta.label}$`, 'i') })[0]).toHaveAttribute('href', journey.cta.to)
  })
})

describe('marketing content', () => {
  it('only refers to media, photos and feature groups that exist', () => {
    const media = [...FEATURE_GROUPS.flatMap((g) => [g.media, g.clip]), ...[COUPLE_JOURNEY, PLANNER_JOURNEY].flatMap((j) => j.chapters.map((c) => c.media))].filter(Boolean)
    for (const key of media) expect(MEDIA[key], key).toBeDefined()
    const photos = [...FEATURE_GROUPS.map((g) => g.photo), COUPLE_JOURNEY.photo, PLANNER_JOURNEY.photo]
    for (const key of photos) expect(PHOTOS[key], key).toBeDefined()
    expect(featureGroup('planners')).toBeDefined()
  })

  it('has every screenshot and clip it refers to', () => {
    const files = Object.values(MEDIA).flatMap((m) => [m.src, m.video]).filter(Boolean)
    const missing = files.filter((file) => !existsSync(`${process.cwd()}/public${file}`))
    expect(missing).toEqual([])
  })

  it('has every photo, large and small, and pictures for every community', () => {
    const files = Object.keys(PHOTOS).flatMap((key) => [photoUrl(key, 2400), photoUrl(key, 600)])
    const missing = files.filter((file) => !existsSync(`${process.cwd()}/public${file}`))
    expect(missing).toEqual([])
    expect(TRADITIONS.filter((t) => traditionPhotos(t.slug).length === 0).map((t) => t.slug)).toEqual([])
    expect(photoUrl('/some/path.png')).toBe('/some/path.png')
  })

  it('gives a phone the small copy, whatever width a place asks for', () => {
    expect(photoUrl('couple-1', 1600)).toBe('/marketing/photos/couple-1.webp')
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    expect(photoUrl('couple-1', 1600)).toBe('/marketing/photos/couple-1-sm.webp')
    vi.unstubAllGlobals()
  })

  it('never shows the same photo twice on a page', () => {
    const shared = [PLACES.footer, PLACES.traditionsMenu]
    const pages = {
      home: [PLACES.homeHero, PLACES.homeGuests, PLACES.homeInvitations, PLACES.homeTraditions, PLACES.sitePreview, PLACES.sitePreviewGallery,
        PLACES.polaroid, COUPLE_JOURNEY.cardPhoto, PLANNER_JOURNEY.cardPhoto, FEATURE_GROUPS.map((g) => g.photo)],
      features: [PLACES.featuresHero, FEATURE_GROUPS.map((g) => g.cardPhoto)],
      couples: [COUPLE_JOURNEY.photo, PLANNER_JOURNEY.cardPhoto, FEATURE_GROUPS.map((g) => g.photo)],
      planners: [PLANNER_JOURNEY.photo, COUPLE_JOURNEY.cardPhoto, FEATURE_GROUPS.map((g) => g.photo)],
      traditions: [PLACES.traditionsHero, TRADITIONS.map((t) => traditionPhotos(t.slug)[0])],
    }
    for (const [page, places] of Object.entries(pages)) {
      const photos = [...places, ...shared].flat(2)
      for (const key of photos) expect(PHOTOS, `${page}: ${key}`).toHaveProperty([key])
      expect(photos.filter((key, i) => photos.indexOf(key) !== i), page).toEqual([])
    }
  })
})
