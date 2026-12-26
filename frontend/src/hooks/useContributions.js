import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { contributionService } from '../services/api';

/** A community's contributions, best supported first, and how many each step has. */
export const useContributions = (tradition) => useQuery({
  queryKey: ['contributions', tradition],
  queryFn: async () => (await contributionService.getForTradition(tradition)).data,
  enabled: !!tradition,
});

/** Communities the guide doesn't cover yet, as people have suggested them. */
export const useSuggestedCommunities = () => useQuery({
  queryKey: ['contributions', 'communities'],
  queryFn: async () => (await contributionService.getCommunities()).data,
});

/** Where to sign in so you come back to this page's community notes afterwards. */
export function useSignInPath() {
  const location = useLocation();
  return `/sign-in?next=${encodeURIComponent(`${location.pathname}#community`)}`;
}
