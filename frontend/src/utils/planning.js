import { weddingPath } from './wedding';

/**
 * "Plan it with Naoa" from a tradition page: the community the couple chose
 * is remembered in this browser while they sign up, create or pick their
 * wedding, then the dashboard's planning wizard picks it up.
 */
const PENDING_KEY = 'naoa.planTradition';

export function rememberPlan(tradition) {
  try {
    if (tradition) localStorage.setItem(PENDING_KEY, tradition);
  } catch {
    // Storage unavailable: the ?tradition= in the links still carries it.
  }
}

export function pendingPlan() {
  try {
    return localStorage.getItem(PENDING_KEY);
  } catch {
    return null;
  }
}

export function clearPlan() {
  try {
    localStorage.removeItem(PENDING_KEY);
  } catch {
    // Nothing to clear.
  }
}

/** Where a wedding's planning wizard lives, optionally for one community. */
export const planPath = (weddingSlug, tradition) => weddingPath(
  weddingSlug,
  `/admin/dashboard/plan${tradition ? `?tradition=${encodeURIComponent(tradition)}` : ''}`,
);

const iso = (date) => date.toISOString().slice(0, 10);

/**
 * Suggested dates for `count` ceremonies in order: three weeks apart, the
 * last three weeks before the wedding — or, without a wedding date (or when
 * that would put them in the past), starting four weeks from today.
 */
export function suggestDates(count, weddingDate, today = new Date()) {
  const DAY = 86400000;
  const gap = 21 * DAY;
  const start = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) + 28 * DAY);
  const wedding = weddingDate ? new Date(`${String(weddingDate).slice(0, 10)}T00:00:00Z`) : null;
  const fromWedding = wedding && !Number.isNaN(wedding.getTime())
    ? new Date(wedding.getTime() - count * gap)
    : null;
  const first = fromWedding && fromWedding >= start ? fromWedding : start;

  return Array.from({ length: count }, (_, i) => iso(new Date(first.getTime() + i * gap)));
}

/** Who usually comes, as the wizard says it. */
export const INVITEE_LABELS = {
  all: 'Everyone',
  families: 'Both families',
  elders: 'Elders and close relatives',
  women: 'The women of the families',
  private: 'Immediate family only',
};

/** Whose home hosts a ceremony, as the wizard says it. */
export const HOSTED_AT_LABELS = {
  bride_home: 'Bride’s family home',
  groom_home: 'Groom’s family home',
  venue: 'A venue',
  other: 'Somewhere else',
};
