import { useCallback, useSyncExternalStore } from 'react';
import { sitePhotoService } from '../services/api';
import { placementByKey } from '../config/placements';

// Which pictures the public pages show, as chosen in the console. Loaded once
// per visit and shared by every photo; until it arrives (or if it can't), each
// place shows its default.
let state = { placements: {}, media: {} };
let loading = null;
const listeners = new Set();

function load() {
  if (loading || import.meta.env.MODE === 'test') return;
  loading = sitePhotoService.get()
    .then((res) => { state = { placements: {}, media: {}, ...res.data }; listeners.forEach((l) => l()); })
    .catch(() => {});
}

const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
const snapshot = () => state;

/** The console calls this after a change, so the site's pictures update at once. */
export function reloadSitePhotos() {
  loading = null;
  load();
}

/** `{ placements, media }`: swapped places, and the uploads they use. */
export function useSitePhotos() {
  load();
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/**
 * `place(key)`: the picture(s) for that place — the console's choice, or its
 * default. A single-picture place gets one key; a list place gets the list.
 */
export function usePlaces() {
  const { placements } = useSitePhotos();
  return useCallback((key) => {
    const meta = placementByKey[key];
    const chosen = placements[key];
    if (!chosen?.length) return meta?.default;
    return meta?.multiple ? chosen : chosen[0];
  }, [placements]);
}
