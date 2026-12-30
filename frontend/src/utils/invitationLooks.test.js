import { INVITATION_TEMPLATES, applyTemplate, fitFontSize, initialsOf, initialsSize, recolour, relayout } from './invitationLooks'
import { canvasSize } from './invitationItems'
import { contrastRatio } from './weddingPalette'

const page = {
  id: 'p1', bgImage: 'https://example.com/photo.jpg',
  content: { en: { title: 'Wanjikũ & Oluwaseun', message: 'Join us', final_1: 'Invite to follow' }, sw: { title: 'Wanjikũ & Oluwaseun', message: 'Karibu' } },
  items: [
    { id: 't', type: 'text', textKey: 'title', y: 10 },
    { id: 'l', type: 'text', textKey: 'final_1', y: 400 },
    { id: 'pic', type: 'image', src: '/a.jpg', x: 5, y: 6, width: 50, height: 50 },
  ],
}

describe('invitation templates', () => {
  it('offers three, each with words that read on its card', () => {
    expect(INVITATION_TEMPLATES).toHaveLength(3)
    INVITATION_TEMPLATES.forEach(({ colors }) => {
      expect(contrastRatio(colors.text, colors.background)).toBeGreaterThan(7)
      if (colors.panel) expect(contrastRatio(colors.text, colors.panel)).toBeGreaterThan(7)
    })
  })

  it.each(INVITATION_TEMPLATES.flatMap((t) => ['portrait', 'landscape'].map((o) => [t.id, o])))('%s, %s: keeps the words, extra lines and pictures, all on the card', (id, orientation) => {
    const { page: next, accentColor } = applyTemplate(page, id, { orientation })
    const { width, height } = canvasSize(orientation)
    expect(next.content).toBe(page.content)
    expect(next.id).toBe('p1')
    expect(next.bgImage).toBeNull()
    expect(accentColor).toMatch(/^#/)
    expect(next.items.filter((i) => i.type === 'text').map((i) => i.textKey)).toEqual(['title', 'message', 'final_1'])
    expect(next.items.find((i) => i.type === 'image')).toMatchObject({ src: '/a.jpg', x: 5, y: 6 })
    expect(next.items.map((i) => i.type)).toEqual(expect.arrayContaining(['calendar_link', 'venue_location', 'rsvp_code']))
    next.items.forEach((i) => {
      expect(i.x).toBeGreaterThanOrEqual(0)
      expect(i.y).toBeGreaterThanOrEqual(0)
      expect(i.x + i.width).toBeLessThanOrEqual(width)
      expect(i.y + i.height).toBeLessThanOrEqual(height)
    })
    expect(new Set(next.items.map((i) => i.id)).size).toBe(next.items.length)
  })

  it('leaves the date, place and code off later pages, and the code off a Save the Date', () => {
    const types = (options) => applyTemplate(page, 'heritage', options).page.items.map((i) => i.type)
    expect(types({ details: false })).not.toEqual(expect.arrayContaining(['calendar_link']))
    expect(types({ withCode: false })).toContain('calendar_link')
    expect(types({ withCode: false })).not.toContain('rsvp_code')
  })

  it('goes from one template to another without leaving drawings behind', () => {
    const first = applyTemplate(page, 'garden-arch').page
    const second = applyTemplate(first, 'editorial').page
    expect(second.items.filter((i) => i.type === 'art').map((i) => i.art)).toEqual(['line', 'line'])
    expect(second.items.filter((i) => i.textKey === 'final_1')).toHaveLength(1)
  })

  it('lays a template out again when the card is turned, keeping what was changed', () => {
    const { page: portrait } = applyTemplate(page, 'editorial')
    portrait.items.find((i) => i.textKey === 'title').color = '#123456'
    const turned = relayout(portrait, 'landscape')
    const fresh = applyTemplate(page, 'editorial', { orientation: 'landscape' }).page
    const box = ({ x, y, width, height, fontSize }) => ({ x, y, width, height, fontSize })
    expect(turned.items.map(box)).toEqual(fresh.items.map(box))
    expect(turned.items.find((i) => i.textKey === 'title').color).toBe('#123456')
  })

  it('keeps an older design on the card when it is turned', () => {
    const turned = relayout({ items: [{ id: 'a', type: 'text', x: 25, y: 580, width: 450, height: 40 }, { id: 'f', type: 'frame' }] }, 'landscape')
    expect(turned.items[0]).toMatchObject({ x: 25, y: 460 })
    expect(turned.items[1]).toMatchObject({ x: 20, y: 20, width: 585, height: 460 })
  })

  it('recolours the words with the card, so nothing is left unreadable', () => {
    const { page: next } = applyTemplate(page, 'editorial')
    const light = recolour(next, { background: '#FCEDDA', accent: '#304B3C', text: '#9B4621' })
    expect(light.backgroundColor).toBe('#FCEDDA')
    light.items.filter((i) => i.type === 'text').forEach((i) => expect(i.color).toBe('#9B4621'))
    light.items.filter((i) => i.look === 'plain').forEach((i) => expect(i.textColor).toBe('#9B4621'))
  })

  it('makes long names smaller instead of letting them run over', () => {
    const box = { width: 300, height: 100, size: 60 }
    expect(fitFontSize('Ann & Bo', box)).toBe(60)
    expect(fitFontSize('Oluwaseunfunmilayo & Bartholomew', box)).toBeLessThan(40)
  })

  it('takes the initials from the names', () => {
    expect(initialsOf('Faith & Brian')).toBe('F & B')
    expect(initialsOf('Faith &amp; brian')).toBe('F & B')
    expect(initialsOf('Akinyi na Otieno')).toBe('A & O')
    expect(initialsOf('Amanda')).toBe('A')
    expect(initialsOf('')).toBe('')
    expect(initialsSize('W & M', { width: 94, fontSize: 38 })).toBeLessThan(38)
    expect(initialsSize('F', { width: 94, fontSize: 38 })).toBe(38)
  })
})
