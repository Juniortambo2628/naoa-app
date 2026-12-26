import { useContext, useMemo } from 'react';
import { DashboardProvider } from '@okjt/dashboard';
import { PermissionsProvider } from '@okjt/ui';
import AuthContext from '../context/AuthContext';
import useRole from '../hooks/useRole';
import { accountPagesFor } from '../config/accountPages';
import { dashboard } from '../dashboard.config';
import { findRecords } from '../utils/findRecords';

/** The kit's providers: the signed-in person's permissions (Naoa's roles) and the dashboard settings. */
export default function KitProviders({ children }) {
  const permissions = useRole();
  const { role } = permissions;
  const isStaff = Boolean(useContext(AuthContext)?.user?.is_superadmin);
  const settings = useMemo(() => ({ ...dashboard, shell: { ...dashboard.shell, accountLinks: accountPagesFor({ role, isStaff }), search: { find: findRecords, placeholder: 'Search this wedding' } } }), [role, isStaff]);
  return (
    <PermissionsProvider value={permissions}>
      <DashboardProvider dashboard={settings}>{children}</DashboardProvider>
    </PermissionsProvider>
  );
}
