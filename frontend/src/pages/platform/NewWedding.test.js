import { slugify } from './NewWedding'

describe('web address from names', () => {
  it('makes lowercase words joined by hyphens', () => {
    expect(slugify('Amina & Tom')).toBe('amina-tom')
    expect(slugify('  Zoë  &  José ')).toBe('zoe-jose')
    expect(slugify('Wanjiru-Kamau!!')).toBe('wanjiru-kamau')
    expect(slugify('')).toBe('')
  })

  it('keeps addresses to 60 characters', () => {
    expect(slugify('a'.repeat(80))).toHaveLength(60)
  })
})
