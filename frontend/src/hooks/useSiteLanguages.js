import { useMemo } from 'react';
import { useContent } from '../context/ContentContext';
import { languageByCode, siteLanguages } from '../config/languages';

/** The wedding's site languages (Settings › Languages), English first, as registry entries. */
export default function useSiteLanguages() {
  const { settings } = useContent();
  const chosen = settings?.site_languages;
  return useMemo(() => siteLanguages(chosen).map(languageByCode), [chosen]);
}
