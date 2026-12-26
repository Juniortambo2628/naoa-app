import { readFileSync } from 'node:fs'
import { AUTO_TRANSLATED, LANGUAGES, canAutoTranslate, localized, siteLanguages, uiFallback } from './languages'

describe('site languages', () => {
  it('always starts with English and drops codes it does not know', () => {
    expect(siteLanguages(['ki', 'xx', 'en', 'sw'])).toEqual(['en', 'ki', 'sw'])
    expect(siteLanguages(undefined)).toEqual(['en', 'sw'])
    expect(siteLanguages([])).toEqual(['en', 'sw'])
  })

  it('has one entry per code', () => {
    const codes = LANGUAGES.map((l) => l.code)
    expect(new Set(codes).size).toBe(codes.length)
  })

  it('only auto-translates languages Google supports, matching the backend allow-list', () => {
    expect(canAutoTranslate('sw')).toBe(true)
    expect(canAutoTranslate('luo')).toBe(true)
    expect(canAutoTranslate('ki')).toBe(false)
    expect(canAutoTranslate('en')).toBe(false)
    const config = readFileSync(`${process.cwd()}/../backend/config/naoa.php`, 'utf8')
    const allowed = config.match(/'translation_targets' => \[([^\]]*)\]/)[1]
    for (const lang of AUTO_TRANSLATED) expect(allowed, lang.code).toContain(`'${lang.mt}'`)
  })
})

describe('localized text', () => {
  const value = { en: 'Welcome', sw: 'Karibu' }

  it('uses the language, then Kiswahili for Kenyan languages, then English', () => {
    expect(localized({ ...value, ki: '(Kikuyu text)' }, 'ki')).toBe('(Kikuyu text)')
    expect(localized(value, 'ki')).toBe('Karibu')
    expect(localized(value, 'fr')).toBe('Welcome')
    expect(localized({ sw: 'Karibu' }, 'fr')).toBe('Karibu')
    expect(localized('Plain', 'sw')).toBe('Plain')
  })

  it('falls back to Kiswahili interface strings only for Kenyan languages', () => {
    expect(uiFallback('kam')).toEqual(['sw', 'en'])
    expect(uiFallback('gu')).toEqual(['en'])
    expect(uiFallback('sw')).toEqual(['en'])
  })
})
