import { moduleForPathIn } from '@okjt/dashboard';

/**
 * Admin modules (pages) by key. The keys match the backend's revision modules
 * (sidebar badges, version history) and what collaborators' presence reports.
 */
export const ADMIN_MODULES = [
  { key: 'dashboard', path: '/admin/dashboard', label: 'Dashboard' },
  { key: 'tasks', path: '/admin/dashboard/tasks', label: 'To-do list' },
  { key: 'budget', path: '/admin/dashboard/budget', label: 'Budget' },
  { key: 'vendors', path: '/admin/dashboard/vendors', label: 'Vendors' },
  { key: 'team', path: '/admin/dashboard/team', label: 'Wedding team' },
  { key: 'run-sheet', path: '/admin/dashboard/run-sheet', label: 'Run-sheet' },
  { key: 'calendar', path: '/admin/dashboard/calendar', label: 'Calendar' },
  { key: 'guests', path: '/admin/dashboard/guests', label: 'Guests' },
  { key: 'rsvps', path: '/admin/dashboard/rsvps', label: 'RSVPs & Messages' },
  { key: 'seating', path: '/admin/dashboard/seating', label: 'Seating Chart' },
  { key: 'stays', path: '/admin/dashboard/stays', label: 'Guest stays' },
  { key: 'design', path: '/admin/dashboard/design', label: 'Design Invitations' },
  { key: 'content', path: '/admin/dashboard/content', label: 'CMS' },
  { key: 'modules', path: '/admin/dashboard/modules', label: 'Modules' },
  { key: 'gallery', path: '/admin/dashboard/gallery', label: 'Gallery' },
  { key: 'schedule', path: '/admin/dashboard/schedule', label: 'Schedule' },
  { key: 'faqs', path: '/admin/dashboard/faqs', label: 'FAQs' },
  { key: 'songs', path: '/admin/dashboard/songs', label: 'Song Requests' },
  { key: 'guestbook', path: '/admin/dashboard/guestbook', label: 'Write to Us' },
  { key: 'enquiries', path: '/admin/dashboard/enquiries', label: 'Enquiries' },
  { key: 'gifts', path: '/admin/dashboard/gifts', label: 'Gifts' },
  { key: 'analytics', path: '/admin/dashboard/analytics', label: 'Analytics' },
  { key: 'checkin', path: '/admin/dashboard/checkin', label: 'Check-In' },
  { key: 'emails', path: '/admin/dashboard/emails', label: 'Email Templates' },
  { key: 'test', path: '/admin/dashboard/test', label: 'Test Lab' },
  { key: 'settings', path: '/admin/dashboard/settings', label: 'Settings' },
  { key: 'users', path: '/admin/dashboard/users', label: 'Users' },
  { key: 'backups', path: '/admin/dashboard/backups', label: 'Backups' },
  { key: 'privacy', path: '/admin/dashboard/privacy', label: 'Privacy' },
];

const BY_KEY = Object.fromEntries(ADMIN_MODULES.map((m) => [m.key, m]));

export const moduleByKey = (key) => BY_KEY[key] || null;

/** The module a dashboard URL belongs to (longest matching path wins). */
export const moduleForPath = (pathname = '') => moduleForPathIn(ADMIN_MODULES, pathname);

/** "Amina Odhiambo" -> "AO"; a stable soft colour per collaborator (the kit's). */
export { initials, collaboratorColor } from '@okjt/dashboard';
