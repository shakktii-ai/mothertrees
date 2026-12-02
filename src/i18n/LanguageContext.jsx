'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import en from './en';
import mr from './mr';

const LanguageContext = createContext({
  lang: 'en',
  setLang: () => {},
  t: en,
  toggleLang: () => {},
});

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState('en');

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('mts_lang') : null;
    if (saved === 'en' || saved === 'mr') {
      setLangState(saved);
    }
  }, []);

  const setLang = (next) => {
    setLangState(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('mts_lang', next);
    }
  };

  const toggleLang = () => setLang(lang === 'en' ? 'mr' : 'en');
  const t = lang === 'mr' ? mr : en;

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, toggleLang }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() {
  return useContext(LanguageContext);
}
