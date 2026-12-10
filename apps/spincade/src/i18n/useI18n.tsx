import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import it from '../locales/it.json';
import en from '../locales/en.json';
import es from '../locales/es.json';
import de from '../locales/de.json';
import fr from '../locales/fr.json';
import { LanguageCode } from '../types';

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  nativeName: string;
  flag: string;
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'it', label: 'IT', nativeName: 'Italiano', flag: '🇮🇹' },
  { code: 'en', label: 'EN', nativeName: 'English', flag: '🇬🇧' },
  { code: 'es', label: 'ES', nativeName: 'Español', flag: '🇪🇸' },
  { code: 'de', label: 'DE', nativeName: 'Deutsch', flag: '🇩🇪' },
  { code: 'fr', label: 'FR', nativeName: 'Français', flag: '🇫🇷' },
];

type TranslationDict = Record<string, unknown>;

const LOCALES: Record<LanguageCode, TranslationDict> = {
  it,
  en,
  es,
  de,
  fr,
};

const STORAGE_KEY = 'spincade_lang_v2';

function getStoredLang(): LanguageCode {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'it' || raw === 'en' || raw === 'es' || raw === 'de' || raw === 'fr') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'it';
}

function resolveKey(dict: TranslationDict, key: string): string | undefined {
  const parts = key.split('.');
  let current: unknown = dict;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

interface I18nContextValue {
  lang: LanguageCode;
  setLang: (lang: LanguageCode) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<LanguageCode>(() => getStoredLang());

  const setLang = useCallback((next: LanguageCode) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>): string => {
      let template = resolveKey(LOCALES[lang], key) ?? resolveKey(LOCALES.it, key) ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          template = template.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
        }
      }
      return template;
    },
    [lang]
  );

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}
