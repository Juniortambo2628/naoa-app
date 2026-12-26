import { useMemo } from 'react';
import { FileText, Globe, KeyRound, MessagesSquare, ShieldCheck } from 'lucide-react';
import '@fontsource-variable/manrope';
import { useAuth } from './context/AuthContext';
import { FOOTER_COLUMNS, MARKETING_NAV, MEDIA, PHOTOS, photoUrl } from './config/marketing';
import { LEGAL, contactLine } from './config/legal';
import { seo } from './seo';
import { usePlaces, useSitePhotos } from './hooks/useSitePhotos';
import { SUGGESTIONS, useSearchItems } from './hooks/useSiteSearch';
import { TraditionsMegaMenu, TraditionsMobileList } from './components/marketing/TraditionsMenu';
import { ThemeToggle, useColorMode } from '@okjt/ui';

/**
 * Naoa's settings for its public pages (@okjt/site): the words, links,
 * pictures and screens the kit's layout and sections show. Colours and fonts
 * are in okjt.config.js.
 */

/** Photo keys from config/marketing, or the picture the Console chose (an upload). */
function usePhotos() {
  const { media } = useSitePhotos();
  return useMemo(() => ({
    url: (key, width) => (media[key] ? (width <= 900 ? media[key].small_url : media[key].url) : photoUrl(key, width)),
    alt: (key) => media[key]?.alt ?? PHOTOS[key],
  }), [media]);
}

export const site = {
  brand: {
    name: 'Naoa',
    logo: { light: '/brand/naoa-logo-light.webp', dark: '/brand/naoa-logo-dark.webp' },
  },

  nav: MARKETING_NAV.map((item) => (item.mega
    ? { ...item, mega: { Menu: TraditionsMegaMenu, MobileList: TraditionsMobileList, id: 'traditions-menu', buttonLabel: 'every community' } }
    : item)),

  // The top bar's search (Ctrl or ⌘ K, or "/"): the pages under `seo`, traditions, features, questions and vendors.
  search: { useItems: useSearchItems, suggestions: SUGGESTIONS, placeholder: 'Search Naoa', help: { to: '/traditions', label: 'See every tradition' } },

  // The light/dark toggle in the top bar (dark mode is the marketing pages' only: src/colorModeScope.js).
  themeToggle: ThemeToggle,
  useColorMode,

  useAccount: () => ({ signedIn: useAuth().isAuthenticated }),
  accountLinks: {
    signIn: { to: '/sign-in', label: 'Sign in' },
    signUp: { to: '/sign-up', label: 'Get started' },
    home: { to: '/weddings', label: 'Your weddings' },
  },

  usePhotos,
  usePlaces,
  media: MEDIA,

  footer: {
    about: 'Naoa is the wedding planning platform for couples and the planners who make it happen: guests, RSVPs, invitations, a wedding website, seating and check-in — all in one place.',
    columns: FOOTER_COLUMNS,
    promises: [
      { icon: ShieldCheck, text: 'Private until you publish' },
      { icon: Globe, text: 'Built in Kenya, for weddings everywhere' },
      { icon: KeyRound, text: 'Two-step verification on every account' },
    ],
    cta: {
      place: 'footer',
      eyebrow: 'Your wedding, in one place',
      title: 'Let’s plan your day, together.',
      text: 'From the first save-the-date to the last guest through the door. Set up your wedding in a minute and publish when it’s ready.',
      primary: { to: '/sign-up', label: 'Start your wedding' },
      secondary: { to: '/features', label: 'Explore features' },
    },
    watermark: 'naoa.',
    copyright: LEGAL.product,
    madeBy: { label: 'Built to last by', name: LEGAL.operator, href: LEGAL.operatorSite, logo: '/okjtechnologies-logo/OKJTechLogo-Black_Transparent.webp' },
  },

  legal: {
    documents: [
      { to: '/terms', label: 'Terms of service', icon: FileText },
      { to: '/privacy', label: 'Privacy policy', icon: ShieldCheck },
      { to: '/community-guidelines', label: 'Community guidelines', icon: MessagesSquare },
    ],
    contact: `Contact ${LEGAL.registeredName || LEGAL.operator} ${contactLine()}.`,
    lastUpdated: LEGAL.lastUpdated,
    seeAlso: [
      { to: '/terms', label: 'Terms of service' },
      { to: '/privacy', label: 'Privacy policy' },
    ],
  },

  seo,
};
