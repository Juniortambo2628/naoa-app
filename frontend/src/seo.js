import { TRADITIONS, traditionBySlug } from './config/traditions.js';

/*
 * Every public page's title and description: the browser tab, search engines,
 * and the preview when a link is shared. The build writes them to seo.json
 * (scripts/write-seo.mjs), where Laravel reads them (the kit's PageTags),
 * since WhatsApp and the others don't run the app. Plain JavaScript only: the
 * build reads this file without Vite.
 */

const DEFAULT_TITLE = 'Naoa — wedding planning, together';
const DEFAULT_DESCRIPTION = 'Plan your wedding with Naoa: guests, RSVPs, invitations, seating and a website for your guests, all in one place.';

const PAGE_METADATA = {
  '/': {
    title: 'Naoa — wedding planning, together',
    description: 'Plan a Kenyan wedding together with both families. Manage guests, invitations, RSVPs, seating, traditions and your wedding website in one place.',
  },
  '/features': {
    title: 'Wedding Planning Features for Couples & Planners | Naoa',
    description: 'Explore Naoa wedding planning tools for guest lists, RSVPs, invitations, seating, budgets, schedules and guest websites.',
  },
  '/for-couples': {
    title: 'Wedding Planning for Couples & Families | Naoa',
    description: 'Plan your wedding with both families in one place. Keep guests, invitations, budgets, traditions and the wedding day organised with Naoa.',
  },
  '/for-planners': {
    title: 'Wedding Planning Software for Planners | Naoa',
    description: 'Manage multiple weddings with one planner dashboard. Coordinate couples, teams, guests, schedules, invitations and budgets with Naoa.',
  },
  '/traditions': {
    title: 'Kenyan Marriage Traditions by Community | Naoa',
    description: 'Explore Kenyan marriage traditions by community, with plain-language guides to customary wedding steps and sources for further reading.',
  },
  '/terms': { title: 'Terms of Service | Naoa', description: 'Read the terms for using Naoa wedding planning services.' },
  '/privacy': { title: 'Privacy Policy | Naoa', description: 'Learn how Naoa handles account information and wedding data.' },
  '/community-guidelines': { title: 'Community Guidelines | Naoa', description: 'How community notes on the Naoa traditions guide work, what to share, and how far to rely on them.' },
};

/** The top bar's search has its own words for these, so they aren't in PAGE_METADATA. */
const OTHER_PAGES = {
  '/vendors': { title: 'Wedding Vendors and Venues in Kenya | Naoa', description: 'Vendors and venues listed on Naoa, with their prices, terms and photos.' },
  '/sign-in': { title: 'Sign in | Naoa', description: 'Sign in to your weddings.', indexable: false },
  '/sign-up': { title: 'Get started | Naoa', description: 'Start your wedding: your names, the date and your own web address.', indexable: false },
};

/** Each community's page gets its own title; an unknown community is "not found". */
function resolve(path) {
  if (OTHER_PAGES[path]) return OTHER_PAGES[path];
  const prefix = '/traditions/';
  if (!path.startsWith(prefix)) return undefined;
  const tradition = traditionBySlug(path.slice(prefix.length));
  if (!tradition) return { title: 'Page not found | Naoa', description: DEFAULT_DESCRIPTION, indexable: false };
  return {
    title: `${tradition.name} Marriage Traditions and Customs | Naoa`,
    description: `Learn about ${tradition.name} marriage traditions in ${tradition.region}, Kenya: the customs, stages and meanings, with sources and guidance to confirm details with your family.`,
  };
}

export const seo = {
  origin: 'https://naoa.okjtech.co.ke',
  siteName: 'Naoa',
  locale: 'en_KE',
  defaultTitle: DEFAULT_TITLE,
  defaultDescription: DEFAULT_DESCRIPTION,
  // Made from the home page's photo and words: 1200 by 630, JPG, under 300 KB.
  image: { src: '/share.jpg', width: 1200, height: 630, alt: 'A bride and groom walking hand in hand under jacaranda blossom, with the words: Plan it together, beautifully.' },
  pages: PAGE_METADATA,
  resolve,
  // A wedding's own pages: never whose wedding it is, since anyone may see the preview.
  private: {
    '/w/': { title: 'A wedding on Naoa', description: 'Open the link for the wedding’s own page.' },
  },
};

/** What the build writes for the server: every page listed out. */
export const forServer = () => ({
  ...seo,
  pages: {
    ...PAGE_METADATA,
    ...Object.fromEntries([...Object.keys(OTHER_PAGES), ...TRADITIONS.map(({ slug }) => `/traditions/${slug}`)].map((path) => [path, resolve(path)])),
  },
});
