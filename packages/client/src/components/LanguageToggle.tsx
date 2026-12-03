import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nContext.js';
import { SUPPORTED_LANGUAGES } from '../i18n/translations.js';
import { Check, ChevronDown, Globe } from 'lucide-react';

interface Props {
  variant?: 'dark' | 'light';
}

export const LanguageToggle: React.FC<Props> = ({ variant = 'dark' }) => {
  const { lang, setLang, pick } = useI18n();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const current = SUPPORTED_LANGUAGES.find((item) => item.code === lang) ?? SUPPORTED_LANGUAGES[0];
  const label = pick({
    en: 'Select language',
    vi: 'Chọn ngôn ngữ',
    ko: '언어 선택',
    zh: '选择语言',
  });

  const classes =
    variant === 'light'
      ? 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border border-slate-300 bg-white/90 hover:bg-white text-slate-800 shadow-xs transition cursor-pointer select-none'
      : 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border border-white/25 bg-white/10 hover:bg-white/20 text-white transition cursor-pointer select-none';

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        data-testid="language-switcher"
        onClick={() => setOpen((v) => !v)}
        className={classes}
        title={label}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Globe size={14} className="opacity-80" aria-hidden="true" />
        <span className="uppercase font-mono">{current.short}</span>
        <ChevronDown size={12} className={`opacity-75 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div
          role="menu"
          data-testid="language-menu"
          className="absolute right-0 top-full mt-1.5 z-[90] min-w-[146px] rounded-lg bg-[#fffaf0] border border-[#9fa694] shadow-xl p-1 flex flex-col gap-0.5 text-[#102e3a]"
        >
          {SUPPORTED_LANGUAGES.map((item) => {
            const active = item.code === lang;
            return (
              <button
                key={item.code}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                data-testid={`lang-opt-${item.code}`}
                onClick={() => {
                  setLang(item.code);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  active ? 'bg-[#102e3a] text-[#fffaf0]' : 'hover:bg-[#eceee0] text-[#102e3a]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span aria-hidden="true">{item.flag}</span>
                  <span>{item.nativeName}</span>
                </span>
                {active && <Check size={13} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
