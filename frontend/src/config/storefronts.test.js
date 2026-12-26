import { houseRuleLines, priceText, stageText, termsLines, maxCapacity } from './storefronts'

describe('storefront wording', () => {
  it('describes payment stages, prices and capacity', () => {
    expect(stageText({ percent: 30, due_rule: 'on_signing' })).toBe('30% on booking')
    expect(stageText({ percent: 70, due_rule: 'before_event', offset_days: 30 })).toBe('70% 30 days before the event')
    expect(stageText({ percent: 0, due_rule: 'before_event', offset_days: 7, refundable: true })).toBe('Refundable deposit, 7 days before the event')
    expect(priceText({ price: 250000, price_type: 'from' })).toMatch(/^From KES 250,000$/)
    expect(priceText({ price: 49000, price_type: 'total', price_includes_tax: false })).toMatch(/KES 49,000 plus taxes/)
    expect(maxCapacity({ capacity: { seated: 300, cocktail: 400 } })).toBe(400)
  })

  it('turns house rules and terms into the sentences couples read', () => {
    const rules = houseRuleLines({ hire_from: '10:00', hire_until: '23:00', music_off_by: '22:00', breakdown_by: '11:00', breakdown_next_day: true, breakdown_penalty: 10000, no_plastic_walkways: true })
    expect(rules).toContain('Music must stop by 22:00.')
    expect(rules.some((l) => l.startsWith('Breakdown must be finished by 11:00 the next day'))).toBe(true)
    expect(houseRuleLines({ no_music_cutoff: true, music_off_by: '22:00' })).toEqual(['No time limit for music.'])
    const lines = Object.fromEntries(termsLines({ payment_stages: [{ percent: 100, due_rule: 'on_the_day' }], cancellation_by_client: [{ days_before: 60, refund_percent: 50 }], overtime: { rate_per_hour: 5000 }, guest_count: {} }))
    expect(lines['If you cancel']).toBe('60+ days before: 50% back')
    expect(lines['Payment schedule']).toBe('100% on the event day')
    expect(lines['Guest numbers']).toBeUndefined()
  })
})
