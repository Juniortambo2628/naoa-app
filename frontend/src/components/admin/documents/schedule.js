/** When a stage or deadline falls due; keys match the backend (DueDates::RULES). */
export const DUE_RULES = {
  on_signing: 'On booking',
  fixed_date: 'On a set date',
  before_event: 'Before the wedding',
  on_the_day: 'On the day',
  after_event: 'After the wedding',
  on_delivery: 'On delivery',
};

export const usesDays = (rule) => ['before_event', 'after_event', 'on_delivery'].includes(rule);
const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

export const EMPTY_STAGE = { label: '', percent: '', percent_of: 'total', amount: '', due_rule: 'on_signing', offset_days: '', date: '', refundable: false };
export const EMPTY_DEADLINE = { label: '', due_rule: 'before_event', offset_days: '', date: '' };

/**
 * Each stage's share of the whole fee. "40% of the balance" is 40% of what
 * the earlier stages left, so 50% then 40% of the balance is 50% + 20%.
 * Mirrors FieldNormaliser::stages on the server.
 */
export function stageShares(stages, value) {
  let remaining = 100;
  return stages.filter((s) => !s.refundable).map((s) => {
    let share = null;
    if (num(s.percent) !== null) share = s.percent_of === 'balance' ? (num(s.percent) * remaining) / 100 : num(s.percent);
    else if (num(s.amount) !== null && num(value)) share = (num(s.amount) / num(value)) * 100;
    remaining -= share ?? 0;
    return share === null ? null : Math.round(share * 100) / 100;
  }).filter((s) => s !== null);
}

/** Whether a contract's stages cover the whole fee, in words. */
export function checkSchedule(stages, value) {
  const shares = stageShares(stages, value);
  if (!shares.length) return [];
  const sum = Math.round(shares.reduce((t, s) => t + s, 0) * 100) / 100;
  const parts = shares.map((s) => `${s}%`).join(' + ');
  const ok = Math.abs(sum - 100) <= 0.5;
  return [{ ok, message: ok ? `The payment stages (${parts}) cover the whole fee` : `The payment stages (${parts}) add up to ${sum}% of the fee, not 100%` }];
}
