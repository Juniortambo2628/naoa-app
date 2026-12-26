import { bucketFor, reminderAt, reminderPresetFor } from './tasks'

describe('to-do dates', () => {
  it('sets reminders at 9 am, the chosen number of days before the due date', () => {
    const at = new Date(reminderAt('day', '2026-11-10'))
    expect([at.getFullYear(), at.getMonth(), at.getDate(), at.getHours()]).toEqual([2026, 10, 9, 9])
    expect(reminderAt('none', '2026-11-10')).toBeNull()
    expect(reminderAt('week', '')).toBeNull()
  })

  it('recognises a preset when editing, and anything else as custom', () => {
    expect(reminderPresetFor(reminderAt('three', '2026-11-10'), '2026-11-10')).toBe('three')
    expect(reminderPresetFor('2026-11-01T15:30:00Z', '2026-11-10')).toBe('custom')
    expect(reminderPresetFor(null, '2026-11-10')).toBe('none')
  })

  it('groups tasks by how soon they are due', () => {
    const now = new Date(2026, 9, 24, 15)
    expect(bucketFor('2026-10-23', now)).toBe('overdue')
    expect(bucketFor('2026-10-24', now)).toBe('week')
    expect(bucketFor('2026-11-20', now)).toBe('month')
    expect(bucketFor('2027-01-01', now)).toBe('later')
    expect(bucketFor(null, now)).toBe('undated')
  })
})
