import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Loader } from '@okjt/ui';
import { traditionBySlug } from '../../config/traditions';
import { rememberPlan, planPath } from '../../utils/planning';

/**
 * "Plan it with Naoa" from a tradition page. Remembers the community, then:
 * signed out → sign up; no wedding yet → set one up; one wedding → its
 * planning wizard; several → choose which (the picker links to the wizard).
 */
export default function PlanStart() {
  const { tradition } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, loading, weddings } = useAuth();

  useEffect(() => {
    if (loading) return;
    const known = traditionBySlug(tradition)?.slug;
    if (known) rememberPlan(known);

    if (!isAuthenticated) {
      navigate('/sign-up', { replace: true });
    } else if (weddings.length === 0) {
      navigate('/new-wedding', { replace: true });
    } else if (weddings.length === 1) {
      window.location.assign(planPath(weddings[0].slug, known));
    } else {
      navigate('/weddings', { replace: true });
    }
  }, [loading, isAuthenticated, weddings, tradition, navigate]);

  return <Loader />;
}
