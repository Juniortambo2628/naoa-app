/**
 * Who runs Naoa, for the terms and privacy policy. Fill in the blanks
 * (marked null) before launch; the pages show a neutral fallback meanwhile.
 */
export const LEGAL = {
  product: 'Naoa',
  site: 'naoa.okjtech.co.ke',
  operator: 'OKJ Technologies',
  operatorSite: 'https://okjtech.co.ke',
  // The registered business name and postal address, as on your registration.
  registeredName: null,
  address: null,
  // Where people write about their data or these terms (e.g. privacy@…).
  contactEmail: null,
  country: 'Kenya',
  lastUpdated: '2026-10-26',
};

/** "privacy@…" or, until it's set, a pointer to the operator's website. */
export function contactLine() {
  return LEGAL.contactEmail
    ? `by email at ${LEGAL.contactEmail}`
    : `through the contact details on ${LEGAL.operatorSite.replace('https://', '')}`;
}
