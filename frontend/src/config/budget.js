import { formatMoney as kitMoney } from '@okjt/ui/helpers';

/**
 * Words for the budget page. Category and method keys match the backend
 * (BudgetItem::CATEGORIES, BudgetPayment::METHODS).
 */
export const BUDGET_CATEGORIES = {
  traditional: { label: 'Traditional ceremony', hint: 'Ruracio, ayie, ntheo — gifts, livestock, the family feast', color: '#8B5E3C' },
  venue: { label: 'Venue', hint: 'Hire, tents, chairs, security', color: '#A67B5B' },
  catering: { label: 'Catering', hint: 'Food, drinks, cake, service', color: '#C8A68E' },
  attire: { label: 'Attire', hint: 'Gown, suits, bridal party, alterations', color: '#7C8B6A' },
  rings: { label: 'Rings', hint: '', color: '#B89B5E' },
  photography: { label: 'Photo & video', hint: '', color: '#6B5D52' },
  decor: { label: 'Décor & flowers', hint: '', color: '#D9A48F' },
  music: { label: 'Music & sound', hint: 'DJ, band, PA, MC', color: '#9A7D8B' },
  stationery: { label: 'Invitations & printing', hint: '', color: '#B0A089' },
  transport: { label: 'Transport', hint: 'Cars, buses for guests, fuel', color: '#5E7A8B' },
  beauty: { label: 'Hair & make-up', hint: '', color: '#C98F8F' },
  accommodation: { label: 'Accommodation', hint: '', color: '#8B9A7D' },
  gifts: { label: 'Gifts & favours', hint: '', color: '#D4B483' },
  officiant: { label: 'Officiant & registration', hint: 'Church, registrar, fees', color: '#4A3F35' },
  other: { label: 'Other', hint: '', color: '#A8A29E' },
};

export const categoryLabel = (key) => BUDGET_CATEGORIES[key]?.label || key;

export const PAYMENT_METHODS = { mpesa: 'M-Pesa', cash: 'Cash', bank: 'Bank transfer', card: 'Card', other: 'Other' };

/** "KES 120,000" — whole amounts; budgets don't need cents. */
export function formatMoney(amount, currency = 'KES') {
  if (amount === null || amount === undefined || amount === '') return '—';
  return kitMoney(amount, { currency });
}

/** Money on a small card: "KES 620K", "KES 1.8M". The exact amount is in the card below. */
export function shortMoney(amount, currency = 'KES') {
  const short = new Intl.NumberFormat('en', { notation: 'compact', maximumSignificantDigits: 3 });
  return Math.abs(amount) < 100000 ? formatMoney(amount, currency) : `${currency} ${short.format(amount)}`;
}

/** "Aug 2026" from "2026-08". */
export const monthLabel = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-KE', { month: 'short', year: 'numeric' });
};
