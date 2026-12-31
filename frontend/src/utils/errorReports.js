import { installErrorReporter } from '@okjt/ui/helpers';
import api from '../services/api';

/**
 * Errors in the browser are written down on Naoa's own server for 7 days. The
 * server takes out names, emails, the wedding's address and guests' codes
 * (ClientErrorController). Nothing is sent from the pages emailed links and
 * Google open: their address is a key. The server holds to the same pages
 * (backend/config/okjt.php, client_errors).
 */
export const PRIVATE_PAGES = [/^\/verify-email/, /^\/accept-invite/, /^\/auth\/google/, /^\/w\/[^/]+\/admin\/accept-invite/];

export const reportErrors = (win) => installErrorReporter({ endpoint: `${api.defaults.baseURL}/client-errors`, skipPages: PRIVATE_PAGES, ...(win && { win }) });
