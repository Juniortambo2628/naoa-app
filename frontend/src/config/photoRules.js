/** Nothing answered yet: what PhotoConsent starts from. */
export const NO_CONSENT = { children: null, agree: false };

/** Whether PhotoConsent's two questions are answered, so the photo can be shared. */
export const consented = ({ children, agree }) => children !== null && agree;

/** Adds the answers to an upload. */
export function appendConsent(form, { children, agree }) {
  form.append('consent', agree ? '1' : '0');
  form.append('shows_children', children ? '1' : '0');
  return form;
}
