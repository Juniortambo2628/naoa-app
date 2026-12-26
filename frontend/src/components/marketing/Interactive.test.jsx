import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AuthContext from '../../context/AuthContext'
import GuestPreview from './GuestPreview'
import ModuleSwitcher from './ModuleSwitcher'
import { WEDDING_PHRASES } from '../../config/weddingPhrases'
import { languageByCode } from '../../config/languages'
import { TRADITIONS } from '../../config/traditions'
import { SITE_MODULES } from '../../config/marketing'
import { SiteProvider, SiteNav, SectionNav } from '@okjt/site'
import { site } from '../../site.config'

describe('rolling wedding phrases', () => {
  it('each is in a known language, with a source, Kiswahili "Naoa" first', () => {
    expect(WEDDING_PHRASES[0]).toMatchObject({ code: 'sw', phrase: 'Naoa' })
    for (const p of WEDDING_PHRASES) {
      expect(languageByCode(p.code), p.code).not.toBeNull()
      expect(p.source, p.code).toMatch(/^https:\/\//)
    }
    expect(new Set(WEDDING_PHRASES.map((p) => p.code)).size).toBe(WEDDING_PHRASES.length)
  })
})

describe('guest preview', () => {
  it('replies to the RSVP and switches to Kiswahili using the real strings', async () => {
    render(<SiteProvider site={site}><GuestPreview /></SiteProvider>)
    fireEvent.click(screen.getByRole('tab', { name: /Replying takes seconds/ }))
    const phone = screen.getByRole('tabpanel')
    expect(await within(phone).findByRole('button', { name: 'Submit RSVP' })).toBeDisabled()
    fireEvent.click(within(phone).getByRole('button', { name: 'Joyfully Accept' }))
    fireEvent.click(within(phone).getByRole('button', { name: 'One more guest' }))
    fireEvent.click(within(phone).getByRole('button', { name: 'Submit RSVP' }))
    expect(within(phone).getByText('Thank You!')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'SW' }))
    expect(within(screen.getByRole('tabpanel')).getByText('Asante!')).toBeInTheDocument()
  })

  it('reserves a gift and moves the programme with the clock', async () => {
    render(<SiteProvider site={site}><GuestPreview /></SiteProvider>)
    fireEvent.click(screen.getByRole('tab', { name: /A registry that reserves/ }))
    fireEvent.click((await screen.findAllByRole('button', { name: 'Reserve' }))[0])
    expect(screen.getByRole('button', { name: /✓ Reserved/ })).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByRole('tab', { name: /The day, hour by hour/ }))
    fireEvent.change(await screen.findByRole('slider', { name: 'Time of day' }), { target: { value: String(18 * 60 + 15) } })
    const now = screen.getByText('Happening Now').closest('li')
    expect(within(now).getByText('Reception Dinner')).toBeInTheDocument()
  })

  it('opens the guest tools from the invitation: table, travel, camera and location', async () => {
    render(<SiteProvider site={site}><GuestPreview /></SiteProvider>)
    fireEvent.click(await within(screen.getByRole('tabpanel')).findByRole('button', { name: 'My table' }))
    expect(await screen.findByText('Your table')).toBeInTheDocument()
    fireEvent.change(screen.getByRole('textbox', { name: 'Find a table or a guest' }), { target: { value: 'Shosho' } })
    expect(screen.getByText('Table 1')).toBeInTheDocument()
    expect(screen.queryByText('Table 7')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /travel folder/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Look up' }))
    expect(screen.getByText('Scheduled')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    expect(screen.getByText('Boarding')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save my travel details' }))
    expect(screen.getByText('Saved for you')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /polaroid camera/ }))
    fireEvent.click(await screen.findByRole('button', { name: /Take photo/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Add to gallery' }))
    expect(screen.getByText('Added to the gallery!')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /Where are you/ }))
    const pin = await screen.findByRole('button', { name: 'Pin my location' })
    expect(pin).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: /Dance floor/ }))
    fireEvent.click(pin)
    expect(screen.getByText(/You’re pinned at the dance floor/)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Achieng’ at the bar.*you at the dance floor/ })).toBeInTheDocument()
  })
})

describe('module switcher', () => {
  it('adds and removes parts of the preview site as modules are switched', () => {
    render(<SiteProvider site={site}><ModuleSwitcher /></SiteProvider>)
    expect(screen.getAllByRole('switch')).toHaveLength(SITE_MODULES.length)
    const faq = screen.getByRole('switch', { name: /Questions & answers/ })
    expect(faq).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(faq)
    expect(faq).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByText(/Is there parking/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'All off' }))
    expect(screen.getByText(/Everything is off/)).toBeInTheDocument()
    expect(screen.getByText(`0 of ${SITE_MODULES.length} switched on`)).toBeInTheDocument()
  })
})

describe('traditions megamenu', () => {
  it('opens to list every community', () => {
    render(
      <AuthContext.Provider value={{ isAuthenticated: false }}>
        <SiteProvider site={site}><MemoryRouter><SiteNav /></MemoryRouter></SiteProvider>
      </AuthContext.Provider>,
    )
    const toggle = screen.getByRole('button', { name: /Traditions: every community/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const menu = document.getElementById('traditions-menu')
    for (const t of TRADITIONS) {
      expect(within(menu).getByRole('link', { name: new RegExp(`^${t.name}`) })).toHaveAttribute('href', `/traditions/${t.slug}`)
    }
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })
})

describe('section bar', () => {
  it('links to each section, marking the first as current', () => {
    render(<SectionNav label="On this page" sections={[{ id: 'a', label: 'First' }, { id: 'b', label: 'Second' }]} />)
    const nav = screen.getByRole('navigation', { name: 'On this page' })
    expect(within(nav).getByRole('link', { name: 'First' })).toHaveAttribute('aria-current', 'location')
    expect(within(nav).getByRole('link', { name: 'Second' })).toHaveAttribute('href', '#b')
  })
})
