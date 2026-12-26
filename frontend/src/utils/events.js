import { siteUrl, weddingSlug } from './wedding';

/** The link a guest opens for their invitation to one event (the wedding day's has no ?event). */
export const eventInvitationLink = (code, eventId) => `${siteUrl()}/invitation/${code}${eventId ? `?event=${eventId}` : ''}`;

/** "Sat 14 Nov 2026" for an event date (YYYY-MM-DD or ISO), or '' when there is none. */
export const formatEventDate = (date) => (date
  ? new Date(`${String(date).slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  : '');

/** The events other than the wedding day a guest is invited to. */
export const otherEvents = (guest) => (guest?.invited_events || []).filter((e) => !e.is_main);

/** Whether a guest is invited to the wedding day (older API answers say nothing: yes). */
export const invitedToMainEvent = (guest) => !guest?.invited_events || guest.invited_events.some((e) => e.is_main);

/** `{ [eventId]: 'yes'|'no' }` → the RSVP API's `responses`. */
export const toResponses = (answers) => Object.entries(answers)
  .filter(([, choice]) => choice)
  .map(([eventId, choice]) => ({ event_id: Number(eventId), attending: choice === 'yes' }));

const guestCodeKey = () => `naoa.guestCode.${weddingSlug() ?? 'site'}`;

/**
 * Remember (in this browser) the code of the guest who opened their
 * invitation, so the programme also shows the invited-only events they're
 * invited to. A convenience: without storage the public programme shows.
 */
export function rememberGuestCode(code) {
  try {
    if (code) localStorage.setItem(guestCodeKey(), String(code).toUpperCase());
  } catch {
    // Storage unavailable (private mode).
  }
}

export function rememberedGuestCode() {
  try {
    return localStorage.getItem(guestCodeKey());
  } catch {
    return null;
  }
}
