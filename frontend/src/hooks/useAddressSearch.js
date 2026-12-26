import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useSearch } from '@okjt/dashboard';

/**
 * Links that open a page at one record, from the header's search: `?q=` fills
 * the page's own search box, and `?view=` opens the list that holds it. Both
 * are read each time a link is followed, on the page already open too; what
 * someone does on the page after that is theirs.
 */
export function useAddressSearch() {
  const { search, key } = useLocation();
  const { setSearchQuery } = useSearch();
  useEffect(() => {
    const q = new URLSearchParams(search).get('q');
    if (!q) return undefined;
    // After the kit's shell, which empties the box when the page changes.
    const timer = setTimeout(() => setSearchQuery(q));
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each link followed
  }, [key]);
}

/** Opens the list named in the address (`?view=done`), when it's one of `ids`. */
export function useAddressView(ids, setView) {
  const { search, key } = useLocation();
  useEffect(() => {
    const view = new URLSearchParams(search).get('view');
    if (ids.includes(view)) setView(view);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each link followed
  }, [key]);
}
