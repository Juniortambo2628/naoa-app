import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { TRADITIONS } from './traditions'
import { exportedTraditionsJson, photoCaption, researchEntriesMarkdown } from './traditionsExport'

describe('traditions as the backend sees them', () => {
  it('backend/resources/traditions.json is up to date (run npm run traditions:export)', () => {
    const onDisk = readFileSync(resolve(__dirname, '../../../backend/resources/traditions.json'), 'utf8')
    expect(onDisk).toBe(exportedTraditionsJson())
  })

  it('docs/research/current-entries.md is up to date (run npm run traditions:export)', () => {
    const onDisk = readFileSync(resolve(__dirname, '../../../docs/research/current-entries.md'), 'utf8')
    expect(onDisk).toBe(researchEntriesMarkdown())
  })

  it('captions photos with the right article', () => {
    expect(photoCaption('Embu')).toBe('An Embu marriage ceremony, with both families gathered')
    expect(photoCaption('Kisii')).toBe('A Kisii marriage ceremony, with both families gathered')
  })

  it('gives every stage a unique, stable key under its community', () => {
    const keys = TRADITIONS.flatMap((t) => t.stages.map((s) => s.key))
    expect(new Set(keys).size).toBe(keys.length)
    TRADITIONS.forEach((t) => t.stages.forEach((s) => expect(s.key).toMatch(new RegExp(`^${t.slug}:[a-z0-9-]+$`))))
  })

  it('suggests events with a known audience and host', () => {
    const events = TRADITIONS.flatMap((t) => t.stages.map((s) => s.event).filter(Boolean))
    expect(events.length).toBeGreaterThan(0)
    events.forEach((e) => {
      expect(['all', 'families', 'elders', 'women', 'private']).toContain(e.invitees)
      if (e.hostedAt) expect(['bride_home', 'groom_home', 'venue', 'other']).toContain(e.hostedAt)
    })
    // Every community offers at least one event to plan.
    TRADITIONS.forEach((t) => expect(t.stages.some((s) => s.event)).toBe(true))
  })

  it('marks unconfirmed lines one way only', () => {
    const line = (l, where) => {
      if (typeof l === 'string') return expect(l.length, where).toBeGreaterThan(0)
      expect(l, where).toEqual({ text: expect.any(String), confirmed: false })
    }
    TRADITIONS.forEach((t) => {
      t.goodToKnow.forEach((tip) => line(tip, t.slug))
      t.stages.forEach((s) => {
        expect([undefined, true, false], s.key).toContain(s.confirmed)
        s.points.forEach((p) => line(p, s.key))
      })
    })
  })

  it('backs what makes a marriage valid with a court citation', () => {
    TRADITIONS.forEach((t) => {
      ;(t.essentialElements ?? []).forEach((e) => {
        expect(e.text, t.slug).toBeTruthy()
        expect(e.citation, `${t.slug}: ${e.text}`).toBeTruthy()
        if (e.url) expect(e.url).toMatch(/^https:\/\//)
      })
      // A step marked essential needs the elements (and their citations) on the page.
      if (t.stages.some((s) => s.essential)) expect(t.essentialElements?.length, t.slug).toBeGreaterThan(0)
      t.stages.forEach((s) => expect([undefined, true, false], s.key).toContain(s.essential))
    })
  })
})
