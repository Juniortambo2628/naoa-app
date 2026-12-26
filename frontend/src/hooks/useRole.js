import { useContext } from 'react';
import AuthContext from '../context/AuthContext';
import { permissionsFor } from '../utils/roles';

/**
 * The signed-in collaborator's role and what it allows ({ role, isOwner, canEdit }).
 * Safe outside the AuthProvider (e.g. component tests): everything is allowed.
 */
export default function useRole() {
  const user = useContext(AuthContext)?.user;
  return permissionsFor(user?.role);
}

/** Hide/keep page actions by role (viewers keep only `readOnly` ones): the kit's, fed by useRole through KitProviders. */
export { useVisibleActions } from '@okjt/ui';
