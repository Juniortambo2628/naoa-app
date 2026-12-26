import { DatabaseBackup, Settings, ShieldCheck, UserCog } from 'lucide-react';

/** The dashboard's account pages: in the header's account menu and its search, not the sidebar. */
const ACCOUNT_PAGES = [
  { path: '/admin/dashboard/users', icon: UserCog, label: 'Users', id: 'header-users', keywords: 'people access invite role helpers' },
  { path: '/admin/dashboard/settings', icon: Settings, label: 'Settings', id: 'header-settings', keywords: 'names date venue publish password two-step' },
  // Retention dates, deleting uploaded files, requests to delete someone's details (owners).
  { path: '/admin/dashboard/privacy', icon: ShieldCheck, label: 'Privacy', id: 'header-privacy', ownerOnly: true, keywords: 'delete details data files retention' },
  // Whole-database backups are Naoa staff only (the API enforces it too).
  { path: '/admin/dashboard/backups', icon: DatabaseBackup, label: 'Backups', id: 'header-backups', staffOnly: true, keywords: 'safe copies restore' },
];

/** The ones this person may open. */
export const accountPagesFor = ({ role, isStaff }) => ACCOUNT_PAGES.filter((page) => (isStaff || !page.staffOnly) && (!page.ownerOnly || role === 'owner'));
