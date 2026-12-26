import { limitLines, PLAN_COPY, priceLabel } from './pricing'

describe('pricing', () => {
  it('reads as a free trial while billing is off', () => {
    expect(priceLabel({ id: 'couple', price: 9900 }, false)).toBe('Free trial')
  })

  it('shows prices once billing is on', () => {
    expect(priceLabel({ id: 'couple', price: 9900, currency: 'KES', period: 'one-off' }, true)).toMatch(/^KES 9[,.\s]?900 one-off$/)
    expect(priceLabel({ id: 'planner', price: 4900, currency: 'KES', period: 1 }, true)).toMatch(/a month$/)
    expect(priceLabel({ id: 'free', price: null }, true)).toBe('Free')
  })

  it('describes limits', () => {
    expect(limitLines({ guests: 50, collaborators: 2, weddings: 1 })).toEqual(['Up to 50 guests', 'Up to 2 people helping you plan'])
    expect(limitLines({ guests: null, weddings: 20 })).toEqual(['Up to 20 weddings'])
  })

  it('has words for every plan', () => {
    expect(Object.keys(PLAN_COPY)).toEqual(['free', 'couple', 'planner'])
  })
})
