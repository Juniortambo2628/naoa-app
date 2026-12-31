import { afterEach, expect, it, vi } from 'vitest';
import { reportErrors } from './errorReports';

const page = (pathname) => {
  const handlers = {};
  const sendBeacon = vi.fn(() => true);
  const win = {
    location: { pathname, origin: 'https://naoa.test', href: `https://naoa.test${pathname}` },
    navigator: { sendBeacon },
    addEventListener: (name, fn) => { handlers[name] = fn; },
  };
  reportErrors(win);
  handlers.unhandledrejection({ reason: new Error('boom') });
  return sendBeacon;
};

afterEach(() => vi.restoreAllMocks());

it('sends an error to Naoa’s own API', () => {
  expect(page('/w/amina-tom/rsvp')).toHaveBeenCalledWith('/api/client-errors', expect.any(Blob));
});

it('sends nothing from a page an emailed link opens', () => {
  ['/verify-email/1/hash', '/accept-invite', '/auth/google', '/w/amina-tom/admin/accept-invite'].forEach((path) => expect(page(path)).not.toHaveBeenCalled());
});
