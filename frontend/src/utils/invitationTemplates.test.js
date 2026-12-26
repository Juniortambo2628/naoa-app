import { buildEventInvitation, templateContent, wordingSource } from './invitationTemplates'
import { toDocument } from './invitationPages'

describe('starter invitations for ceremonies', () => {
  it('writes English and Kiswahili, translates where Google can, and falls back to Kiswahili', async () => {
    const translate = vi.fn(async (text, lang) => `[${lang}] ${text}`)
    const content = await templateContent({
      eventName: 'Ayie', meaning: 'The mother’s consent', coupleNames: 'Akinyi & Otieno',
      languages: ['en', 'sw', 'luo', 'ki'], translate,
    })

    expect(content.en.message).toBe('Together with our families, we warmly invite you to join us for Ayie.')
    expect(content.sw.message).toContain('tunakualika')
    expect(content.sw.meaning).toBe('[sw] The mother’s consent')
    expect(content.luo.message).toBe('[luo] Together with our families, we warmly invite you to join us for Ayie.')
    expect(content.ki).toEqual(content.sw) // Gĩkũyũ: no machine translation
    expect(content.en.eyebrow).toBe('AYIE')
    expect(wordingSource('luo')).toBe('translated')
    expect(wordingSource('ki')).toBe('fallback')
    expect(wordingSource('sw')).toBe('written')
  })

  it('keeps going when translation fails', async () => {
    const content = await templateContent({
      eventName: 'Meko', meaning: 'Taking the bride home', coupleNames: 'A & B',
      languages: ['en', 'so'], translate: vi.fn().mockRejectedValue(new Error('offline')),
    })
    expect(content.so).toEqual(content.sw)
    expect(content.sw.meaning).toBe('Taking the bride home')
  })

  it('escapes names, since card text is rendered as HTML', async () => {
    const content = await templateContent({ eventName: '<b>Ayie</b>', meaning: 'x', coupleNames: 'A & <i>B</i>', languages: ['en'] })
    expect(content.en.title).toBe('A &amp; &lt;i&gt;B&lt;/i&gt;')
    expect(content.en.message).not.toContain('<b>')
  })

  it('builds a one-page document the designer opens as is', () => {
    const doc = buildEventInvitation({ content: { en: { title: 'A & B' } }, region: 'Nyanza', withVenue: true })
    expect(toDocument(doc)).toEqual(doc)
    expect(doc.pages[0].items.map((i) => i.type)).toEqual(
      expect.arrayContaining(['frame', 'text', 'calendar_link', 'venue_location', 'rsvp_code']),
    )
    expect(buildEventInvitation({ content: {}, region: 'Coast' }).pages[0].items.some((i) => i.type === 'venue_location')).toBe(false)
  })
})
