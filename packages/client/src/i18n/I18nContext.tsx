import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  getLocale,
  isSupportedLanguage,
  pickText,
  SUPPORTED_LANGUAGES,
  translate,
  type Language,
  type LocaleData,
} from './locales/index.js';

interface I18nContextType {
  lang: Language;
  locale: LocaleData;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  pick: <T>(map: Record<Language, T>) => T;
  t: (keyPath: string, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextType | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem('one_monopoly_lang');
    return isSupportedLanguage(saved) ? saved : 'en';
  });

  const locale = getLocale(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = locale.meta.pageTitle;
  }, [lang, locale.meta.pageTitle]);

  const setLang = (newLang: Language) => {
    setLangState(newLang);
    localStorage.setItem('one_monopoly_lang', newLang);
  };

  const toggleLang = () => {
    const idx = SUPPORTED_LANGUAGES.findIndex((item) => item.code === lang);
    const next = SUPPORTED_LANGUAGES[(idx + 1) % SUPPORTED_LANGUAGES.length].code;
    setLang(next);
  };

  const pick = <T,>(map: Record<Language, T>): T => pickText(lang, map);
  const t = (keyPath: string, params?: Record<string, string | number>): string =>
    translate(lang, keyPath, params);

  return (
    <I18nContext.Provider value={{ lang, locale, setLang, toggleLang, pick, t }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextType {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return context;
}
