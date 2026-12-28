import { useTranslation } from 'react-i18next';
import { Globe, Check } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import useSiteLanguages from '../hooks/useSiteLanguages';

/** The guest site's language menu: the languages the couple chose in Settings › Languages. */
export default function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const languages = useSiteLanguages();

  const currentLang = languages.find(l => l.code === i18n.language) || languages[0];

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLanguageChange = (code) => {
    i18n.changeLanguage(code);
    setIsOpen(false);
  };

  if (languages.length < 2) return null;

  return (
    <div className="relative" ref={containerRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label={`${currentLang.native} ${currentLang.code.toUpperCase()}, change language`}
        aria-haspopup="true"
        aria-expanded={isOpen}
        className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-stone-600 hover:text-[#A67B5B] hover:bg-stone-50 rounded-lg transition-all"
      >
        <Globe className="w-4 h-4" aria-hidden="true" />
        <span className="hidden md:inline">{currentLang.native}</span>
        <span className="md:hidden">{currentLang.code.toUpperCase()}</span>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="absolute right-0 mt-2 w-56 max-h-80 overflow-y-auto bg-white rounded-xl shadow-xl border border-stone-100 py-2 z-50"
          >
            {languages.map((lang) => (
              <button
                key={lang.code}
                onClick={() => handleLanguageChange(lang.code)}
                className="w-full text-left px-4 py-3 text-sm hover:bg-[#FAF7F2] transition-colors flex items-center justify-between group"
              >
                <span className="flex flex-col">
                    <span className={`font-medium ${i18n.language === lang.code ? 'text-[#A67B5B]' : 'text-stone-600'}`}>
                        {lang.native}
                    </span>
                    {lang.native !== lang.name && <span className="text-xs text-stone-400">{lang.name}</span>}
                </span>
                {i18n.language === lang.code && (
                    <Check className="w-4 h-4 text-[#A67B5B]" />
                )}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
