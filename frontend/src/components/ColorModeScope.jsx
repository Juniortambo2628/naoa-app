import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { applyColorModeFor } from '../colorModeScope';

/**
 * Keeps dark mode to the marketing pages and the dashboard as people move
 * around (src/colorModeScope.js).
 *
 * @param {string} [base] - the router's basename, for a wedding's own pages (/w/{slug})
 */
export default function ColorModeScope({ base = '' }) {
  const { pathname: path } = useLocation();
  const pathname = `${base}${path}`;
  useLayoutEffect(() => {
    applyColorModeFor(pathname);
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onChange = () => applyColorModeFor(pathname);
    media?.addEventListener?.('change', onChange);
    return () => media?.removeEventListener?.('change', onChange);
  }, [pathname]);
  return null;
}
