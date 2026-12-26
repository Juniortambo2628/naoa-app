import { suggestDates, planPath, rememberPlan, pendingPlan, clearPlan } from './planning'

describe('planning helpers', () => {
  const today = new Date(2026, 9, 26) // 26 Oct 2026

  it('spaces ceremonies three weeks apart, the last three weeks before the wedding', () => {
    expect(suggestDates(3, '2027-06-12', today)).toEqual(['2027-04-10', '2027-05-01', '2027-05-22'])
  })

  it('starts four weeks out when the wedding is too close or has no date', () => {
    expect(suggestDates(2, '2026-11-20', today)).toEqual(['2026-11-23', '2026-12-14'])
    expect(suggestDates(1, null, today)).toEqual(['2026-11-23'])
  })

  it('remembers the community chosen on a tradition page until the wizard takes it', () => {
    rememberPlan('luo')
    expect(pendingPlan()).toBe('luo')
    clearPlan()
    expect(pendingPlan()).toBeNull()
  })

  it('links to a wedding’s planning wizard', () => {
    expect(planPath('amina-tom', 'luo')).toBe('/w/amina-tom/admin/dashboard/plan?tradition=luo')
    expect(planPath('amina-tom')).toBe('/w/amina-tom/admin/dashboard/plan')
  })
})
