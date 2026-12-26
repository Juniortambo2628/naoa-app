import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const ICONS = {
  dark: { png: '/brand/favicon-dark-32.png', touch: '/brand/favicon-dark-180.png' },
  light: { png: '/brand/favicon-light-32.png', touch: '/brand/favicon-light-180.png' },
};

/** The wedding dashboard (any `/admin` page) shows the light favicon; every public page the dark one. */
const faviconFor = (pathname) => (/\/admin(\/|$)/.test(pathname) ? 'light' : 'dark');

export default function BrandFavicon() {
  const { pathname } = useLocation();
  // Inside a wedding the router's path is already past /w/<slug>, e.g. /admin/dashboard.
  const tone = faviconFor(pathname);
  useEffect(() => {
    const icon = ICONS[tone];
    document.querySelectorAll('link[rel="icon"]').forEach((link) => { link.href = icon.png; });
    document.querySelectorAll('link[rel="apple-touch-icon"]').forEach((link) => { link.href = icon.touch; });
  }, [tone]);
  return null;
}
