import React from 'react';
import { useI18n } from '../i18n/I18nContext.js';
import { Globe } from 'lucide-react';

interface Props {
  variant?: 'dark' | 'light';
}

export const LanguageToggle: React.FC<Props> = ({ variant = 'dark' }) => {
  const { lang, toggleLang } = useI18n();

  const classes =
    variant === 'light'
      ? 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border border-slate-300 dark:border-slate-600 bg-white/80 hover:bg-white text-slate-800 dark:text-slate-100 shadow-xs transition cursor-pointer select-none'
      : 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border border-white/25 bg-white/10 hover:bg-white/20 text-white transition cursor-pointer select-none';

  return (
    <button
      type="button"
      onClick={toggleLang}
      className={classes}
      title={lang === 'en' ? 'Chuyển sang Tiếng Việt' : 'Switch to English'}
      aria-label={lang === 'en' ? 'Chuyển sang Tiếng Việt' : 'Switch to English'}
    >
      <Globe size={14} className="opacity-80" />
      <span className="uppercase font-mono">{lang === 'en' ? 'EN' : 'VI'}</span>
    </button>
  );
};
