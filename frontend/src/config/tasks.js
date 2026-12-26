/** Words and dates for the to-do list. Category keys match the backend (Task::CATEGORIES). */
export const TASK_CATEGORIES = {
  general: 'General',
  traditional: 'Traditional ceremony',
  guests: 'Guests & invitations',
  vendors: 'Suppliers',
  budget: 'Money',
  legal: 'Legal & registration',
  attire: 'Attire',
  'day-of': 'On the day',
  after: 'After the wedding',
};

/** Reminders sent at 9 am, so many days before the due date (or a time of your own). */
export const REMINDER_HOUR = 9;

export const REMINDER_PRESETS = {
  none: { label: 'No reminder' },
  same: { label: 'On the due date', days: 0 },
  day: { label: 'The day before', days: 1 },
  three: { label: 'Three days before', days: 3 },
  week: { label: 'A week before', days: 7 },
  custom: { label: 'At a time I choose' },
};

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** The reminder time (ISO) for a preset, a due date ("YYYY-MM-DD") and a custom datetime-local value. */
export function reminderAt(preset, dueDate, custom) {
  if (preset === 'custom') return custom ? new Date(custom).toISOString() : null;
  const days = REMINDER_PRESETS[preset]?.days;
  if (days === undefined || !dueDate) return null;
  const [y, m, d] = dueDate.split('-').map(Number);
  return new Date(y, m - 1, d - days, REMINDER_HOUR).toISOString();
}

/** Which preset an existing reminder matches, so the form shows it back. */
export function reminderPresetFor(remindAt, dueDate) {
  if (!remindAt) return 'none';
  const match = Object.keys(REMINDER_PRESETS).find((key) => REMINDER_PRESETS[key].days !== undefined
    && reminderAt(key, dueDate) === new Date(remindAt).toISOString());
  return match || 'custom';
}

/** overdue · week · month · later · undated, for grouping open tasks. */
export function bucketFor(dueDate, now = new Date()) {
  if (!dueDate) return 'undated';
  const [y, m, d] = dueDate.split('-').map(Number);
  const days = Math.round((new Date(y, m - 1, d) - startOfDay(now)) / 86400000);
  if (days < 0) return 'overdue';
  if (days <= 7) return 'week';
  if (days <= 31) return 'month';
  return 'later';
}
