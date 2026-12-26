import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en/translation.json';
import sw from './locales/sw/translation.json';
import zh from './locales/zh/translation.json';
import ms from './locales/ms/translation.json';
import luo from './locales/luo/translation.json';
import { uiFallback } from './config/languages';

// Interface strings (buttons, labels). Other site languages fall back per
// config/languages.js — Kenyan languages to Kiswahili, then English — while
// the couple's own words come from the CMS in every language they choose.
i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      sw: { translation: sw },
      zh: { translation: zh },
      ms: { translation: ms },
      luo: { translation: luo }
    },
    lng: 'en', // default language
    fallbackLng: (code) => uiFallback(code),
    interpolation: {
      escapeValue: false // react already safes from xss
    }
  });

export default i18n;
