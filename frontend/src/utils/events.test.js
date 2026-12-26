import { toResponses, invitedToMainEvent, otherEvents, eventInvitationLink } from './events'

describe('event helpers', () => {
  const guest = {
    unique_code: 'ABC123',
    invited_events: [
      { id: 1, name: 'Wedding day', is_main: true },
      { id: 2, name: 'Ayie', is_main: false },
    ],
  }

  it('turns chosen answers into RSVP responses, skipping unanswered events', () => {
    expect(toResponses({ 2: 'yes', 3: 'no', 4: null })).toEqual([
      { event_id: 2, attending: true },
      { event_id: 3, attending: false },
    ])
  })

  it('tells the wedding day from the other events', () => {
    expect(otherEvents(guest).map((e) => e.name)).toEqual(['Ayie'])
    expect(invitedToMainEvent(guest)).toBe(true)
    expect(invitedToMainEvent({ invited_events: [{ id: 2, is_main: false }] })).toBe(false)
    // Older API answers without invited_events: the wedding day, as before.
    expect(invitedToMainEvent({})).toBe(true)
  })

  it('links to one event’s invitation, or the wedding day’s', () => {
    expect(eventInvitationLink('ABC123', 2)).toMatch(/\/invitation\/ABC123\?event=2$/)
    expect(eventInvitationLink('ABC123', null)).toMatch(/\/invitation\/ABC123$/)
  })
})
