import { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react';
import { loadLanguage, saveLanguage } from '../storage/language-storage.js';

const directions = { ar: 'rtl', en: 'ltr' };

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(loadLanguage);

  // Set on <html> so the whole page flips, and before the browser paints
  // so nobody sees new words in the old direction.
  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = directions[language];
  }, [language]);

  useEffect(() => saveLanguage(language), [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

// Takes a word list of { key: { en, ar } } and returns { key: text } in the current language.
export function useWords(wordList) {
  const { language } = useLanguage();

  return Object.fromEntries(
    Object.entries(wordList).map(([key, translations]) => {
      const text = translations[language];
      // A missing translation must be noticed while building, not on stage.
      if (!text) {
        throw new Error(`Missing "${language}" text for the word "${key}"`);
      }
      return [key, text];
    }),
  );
}
