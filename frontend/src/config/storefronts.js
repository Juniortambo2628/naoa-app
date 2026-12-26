/**
 * Storefronts (Phase 6): the words shared by the vendor's onboarding, the
 * public directory and the couple's booking screens.
 */

export const CATEGORIES = {
  venue: 'Venue', catering: 'Catering', photography: 'Photography and video', music: 'Music and DJ',
  decor: 'Décor and tents', makeup: 'Hair and make-up', cake: 'Cake', transport: 'Transport',
  planner: 'Planning', attire: 'Attire', mc: 'MC', other: 'Other',
};

export const BUSINESS_TYPES = { sole_trader: 'Sole trader', partnership: 'Partnership', company: 'Limited company' };

export const COUNTIES = [
  'Baringo', 'Bomet', 'Bungoma', 'Busia', 'Elgeyo-Marakwet', 'Embu', 'Garissa', 'Homa Bay', 'Isiolo', 'Kajiado',
  'Kakamega', 'Kericho', 'Kiambu', 'Kilifi', 'Kirinyaga', 'Kisii', 'Kisumu', 'Kitui', 'Kwale', 'Laikipia', 'Lamu',
  'Machakos', 'Makueni', 'Mandera', 'Marsabit', 'Meru', 'Migori', 'Mombasa', 'Murang’a', 'Nairobi', 'Nakuru',
  'Nandi', 'Narok', 'Nyamira', 'Nyandarua', 'Nyeri', 'Samburu', 'Siaya', 'Taita-Taveta', 'Tana River',
  'Tharaka-Nithi', 'Trans Nzoia', 'Turkana', 'Uasin Gishu', 'Vihiga', 'Wajir', 'West Pokot',
];

export const DUE_RULES = {
  on_signing: 'On booking', before_event: 'Days before the event', on_the_day: 'On the event day',
  after_event: 'Days after the event', on_delivery: 'On delivery',
};

export const PAYMENT_METHODS = { mpesa_paybill: 'M-Pesa paybill', mpesa_till: 'M-Pesa till', mpesa_number: 'M-Pesa number', bank: 'Bank account' };

export const EXTRA_UNITS = { flat: 'flat', per_hour: 'per hour', per_guest: 'per guest', per_day: 'per day' };

export const SETTINGS = { outdoor: 'Outdoor', covered: 'Covered', indoor: 'Indoor' };

export const LAYOUTS = { seated: 'Seated', cocktail: 'Cocktail', theatre: 'Theatre', ceremony: 'Ceremony' };

export const MEAL_PLAN_CODES = { RO: 'Room only', BB: 'Bed & breakfast', HB: 'Half board', FB: 'Full board' };

export const BOOKING_STATUS = {
  accepted: 'Waiting for the vendor', confirmed: 'Confirmed', declined: 'Declined by the vendor', cancelled: 'Cancelled',
};

/** The onboarding steps, in order. `venue` only for venues. */
export const STEPS = [
  { id: 'business', label: 'Business details', hint: 'Who you are' },
  { id: 'verification', label: 'Checks', hint: 'KRA PIN and registration' },
  { id: 'services', label: 'Services and prices', hint: 'What’s included' },
  { id: 'terms', label: 'Terms', hint: 'Payments, cancellation' },
  { id: 'payments', label: 'How to pay you', hint: 'Paybill, till, bank' },
  { id: 'portfolio', label: 'Photos', hint: 'At least 3' },
  { id: 'venue', label: 'Spaces and rules', hint: 'Capacity, house rules' },
  { id: 'review', label: 'Review and publish', hint: 'Go live' },
];

export const kes = (n) => `KES ${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

export const pct = (n) => `${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 1 })}%`;

/** "30% on booking", "70% 30 days before the event". */
export const stageText = (s) => {
  const when = s.due_rule === 'before_event' ? `${s.offset_days ?? 0} days before the event`
    : s.due_rule === 'after_event' ? `${s.offset_days ?? 0} days after the event`
      : (DUE_RULES[s.due_rule] || s.due_rule).toLowerCase();
  return s.refundable ? `Refundable deposit, ${when}` : `${pct(s.percent)} ${when}`;
};

/** "Starts at KES 250,000" or "KES 250,000", with tax noted. */
export const priceText = (service) => {
  if (!service?.price) return 'Price on request';
  const amount = kes(service.price);
  return `${service.price_type === 'from' ? `From ${amount}` : amount}${service.price_includes_tax === false ? ' plus taxes' : ''}`;
};

export const maxCapacity = (space) => Math.max(0, ...Object.values(space?.capacity || {}).map(Number).filter(Number.isFinite));

/** The house rules as sentences, for the storefront page and the terms the couple accepts. */
export const houseRuleLines = (rules = {}) => [
  rules.hire_from && rules.hire_until && `The venue can be used from ${rules.hire_from} to ${rules.hire_until}.`,
  rules.no_music_cutoff ? 'No time limit for music.' : rules.music_off_by && `Music must stop by ${rules.music_off_by}.`,
  rules.setup_from === 'day_before' && 'Set-up can start the day before the event, not earlier.',
  rules.setup_from === 'same_day' && 'Set-up only on the event day.',
  rules.breakdown_by && `Breakdown must be finished by ${rules.breakdown_by}${rules.breakdown_next_day ? ' the next day' : ''}${rules.breakdown_penalty ? `; late breakdown costs ${kes(rules.breakdown_penalty)}` : ''}.`,
  rules.caterer_insurance && 'Outside caterers must show insurance.',
  rules.no_plastic_walkways && 'No plastic walkways.',
  ...(rules.other || []),
].filter(Boolean);

/** The terms as labelled lines, the way the couple reads them before accepting. */
export const termsLines = (t) => {
  if (!t) return [];
  const guests = [t.guest_count?.minimum && `minimum ${t.guest_count.minimum} guests`, t.guest_count?.tolerance_percent && `final numbers may vary by ${t.guest_count.tolerance_percent}%`, t.guest_count?.note].filter(Boolean).join('; ');
  const overtime = [t.overtime?.rate_per_hour && `${kes(t.overtime.rate_per_hour)} per hour`, t.overtime?.note].filter(Boolean).join('; ');
  return [
    ['Payment schedule', (t.payment_stages || []).map(stageText).join(' · ')],
    ['Refundable deposit', t.refundable_deposit ? kes(t.refundable_deposit) : null],
    ['What is refundable', t.refund_note],
    ['If you cancel', (t.cancellation_by_client || []).map((c) => `${c.days_before}+ days before: ${pct(c.refund_percent)} back`).join(' · ')],
    ['If they cancel', t.cancellation_by_vendor],
    ['Postponing', t.postponement],
    ['Delivery', t.delivery_time],
    ['Late delivery', t.late_delivery],
    ['Guest numbers', guests],
    ['Overtime', overtime],
  ].filter(([, v]) => v);
};

/** Save a downloaded PDF (axios blob response). */
export const saveBlob = (res, name) => {
  const url = URL.createObjectURL(res.data instanceof Blob ? res.data : new Blob([res.data], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};
