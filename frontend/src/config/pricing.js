/**
 * How the landing and billing pages describe Naoa's plans. Prices, periods
 * and limits come from the API (GET /api/plans, set in the backend's
 * config/naoa.php); this file holds only the words around them.
 */
export const PLAN_COPY = {
  free: {
    tagline: 'Try everything on a smaller guest list',
    cta: 'Start free',
    features: ['Your wedding website', 'RSVPs and digital invitations', 'Every module, on a smaller guest list'],
  },
  couple: {
    tagline: 'Everything for your own wedding',
    cta: 'Start planning',
    features: [
      'Your wedding website at naoa.okjtech.co.ke/w/your-names',
      'Both families’ guests in one place, with replies and plus-ones',
      'Your community’s ceremonies planned for you, each with its own guests',
      'Invitations with each guest’s name, by WhatsApp or email',
      'Seating plan, order of the day and welcome at the gate',
      'Photo gallery, gift list, song requests and guestbook',
      'Family and friends helping you plan',
    ],
  },
  planner: {
    tagline: 'For wedding planners running many weddings',
    cta: 'Start as a planner',
    highlight: true,
    features: [
      'Everything in Couple, for every wedding you run',
      'All your weddings under one sign-in',
      'Your business name on your account',
      'Each couple invited onto their own wedding',
    ],
  },
};

/** The trial's limits while the API can't be reached (the backend's naoa.billing.trial_limits). */
export const TRIAL_FALLBACK = { guests: 50, collaborators: 2, weddings: 3 };

/** The plans the landing page shows while the API can't be reached (or billing is off). */
export const FALLBACK_PLANS = [
  { id: 'couple', name: 'Couple', price: null, limits: {} },
  { id: 'planner', name: 'Planner', price: null, limits: {} },
];

/**
 * "KES 9,900 one-off" / "KES 4,900 a month" / "Free trial".
 * `plan` is a plan from the API; `billingEnabled` false = the trial.
 */
export function priceLabel(plan, billingEnabled = false) {
  if (!billingEnabled || !plan) return 'Free trial';
  if (plan.price === null || plan.price === undefined) return plan.id === 'free' ? 'Free' : 'Contact us';
  const amount = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(plan.price);
  const period = plan.period === 'one-off' ? 'one-off'
    : plan.period === 1 ? 'a month' : `every ${plan.period} months`;
  return `${plan.currency || 'KES'} ${amount} ${period}`;
}

/** "Up to 500 guests" lines from a plan's limits (null = unlimited). */
export function limitLines(limits = {}) {
  const line = (n, one, many) => (n === null || n === undefined ? null : `Up to ${n} ${n === 1 ? one : many}`);
  return [
    line(limits.guests, 'guest', 'guests'),
    line(limits.collaborators, 'person helping you plan', 'people helping you plan'),
    limits.weddings > 1 ? line(limits.weddings, 'wedding', 'weddings') : null,
  ].filter(Boolean);
}
