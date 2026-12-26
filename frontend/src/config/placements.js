import { FEATURE_GROUPS, PLACES, traditionPhotos } from './marketing';
import { COUPLE_JOURNEY, PLANNER_JOURNEY } from './journeys';
import { TRADITIONS } from './traditions';

/**
 * Every place on Naoa's public pages that shows a photo, with the picture it
 * shows by default. Naoa staff can swap any of them in the console (Site
 * images); `usePlaces()` gives the page the swap, or the default.
 *
 * `multiple`: a list cross-fades (heroes, banners) — or, with `count`, is shown
 * side by side. `shape` is a hint for choosing a picture that crops well.
 */
const place = (key, page, label, value, extra = {}) => ({ key, page, label, default: value, multiple: Array.isArray(value), shape: 'wide', ...extra });

export const PLACEMENTS = [
  place('homeHero', 'Home', 'Hero background', PLACES.homeHero, { shape: 'full screen, wide', multiple: true }),
  place('homeHeroPhone', 'Home', 'Hero background on phones', PLACES.homeHeroPhone, { shape: 'tall (9:16)' }),
  place('homeGuests', 'Home', 'Card: “Both families’ guests, in one list”', PLACES.homeGuests),
  place('homeInvitations', 'Home', 'Card: “Invitations they’ll keep”', PLACES.homeInvitations),
  place('journey-couples-card', 'Home', 'Card: For couples (also on For planners)', COUPLE_JOURNEY.cardPhoto, { shape: 'tall' }),
  place('journey-planners-card', 'Home', 'Card: For planners (also on For couples)', PLANNER_JOURNEY.cardPhoto, { shape: 'tall' }),
  place('homeTraditions', 'Home', 'Card: Know the traditions', PLACES.homeTraditions),
  place('sitePreview', 'Home', 'Mini wedding website: cover photo', PLACES.sitePreview),
  place('sitePreviewGallery', 'Home', 'Mini wedding website: gallery thumbnails', PLACES.sitePreviewGallery, { count: 3, shape: 'small, any' }),
  place('polaroid', 'Home', 'Guest phone: polaroid camera photo', PLACES.polaroid, { shape: 'square' }),
  ...FEATURE_GROUPS.map((g) => place(`group-${g.id}`, 'Home & journeys', `Feature: ${g.eyebrow}`, g.photo)),
  place('featuresHero', 'Features', 'Hero background', PLACES.featuresHero, { shape: 'full screen, wide', multiple: true }),
  ...FEATURE_GROUPS.map((g) => place(`group-${g.id}-card`, 'Features', `Card: ${g.eyebrow}`, g.cardPhoto, { shape: 'tall' })),
  place('journey-couples', 'For couples', 'Hero background', COUPLE_JOURNEY.photo, { shape: 'full screen, wide', multiple: true }),
  place('journey-planners', 'For planners', 'Hero background', PLANNER_JOURNEY.photo, { shape: 'full screen, wide', multiple: true }),
  place('traditionsHero', 'Traditions', 'Hero background', PLACES.traditionsHero, { shape: 'full screen, wide', multiple: true }),
  place('traditionsMenu', 'Everywhere', 'Traditions menu picture', PLACES.traditionsMenu, { shape: 'tall' }),
  place('footer', 'Everywhere', '“Let’s plan your day” banner above the footer', PLACES.footer),
  ...TRADITIONS.map((t) => place(`tradition-${t.slug}`, 'Traditions', `${t.name}: banner (first is the card)`, traditionPhotos(t.slug))),
];

export const PLACEMENT_PAGES = [...new Set(PLACEMENTS.map((p) => p.page))];

export const placementByKey = Object.fromEntries(PLACEMENTS.map((p) => [p.key, p]));
