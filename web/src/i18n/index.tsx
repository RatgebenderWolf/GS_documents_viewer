import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import de from './de.json';
import en from './en.json';

/**
 * Oberflächentexte. Weitere Sprache ergänzen: JSON-Datei mit denselben
 * Schlüsseln anlegen und hier in MESSAGES eintragen.
 */
const MESSAGES: Record<string, Record<string, string>> = { de, en };
export const UI_LANGUAGES = Object.keys(MESSAGES);
const STORAGE_KEY = 'gs.uiLang';

function initialLang(): string {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved && MESSAGES[saved]) return saved;
  const nav = navigator.language?.slice(0, 2).toLowerCase();
  return nav && MESSAGES[nav] ? nav : 'de';
}

type T = (key: string, vars?: Record<string, string | number>) => string;
interface I18n {
  lang: string;
  setLang: (l: string) => void;
  t: T;
  formatDate: (iso?: string) => string;
}

const Ctx = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState(initialLang);
  const setLang = useCallback((l: string) => {
    localStorage.setItem(STORAGE_KEY, l);
    setLangState(l);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<I18n>(() => {
    const msgs = MESSAGES[lang] ?? MESSAGES.de;
    const t: T = (key, vars) => {
      let s = msgs[key] ?? MESSAGES.de[key] ?? key;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    };
    const fmt = new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : 'en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
    return { lang, setLang, t, formatDate: (iso) => (iso ? fmt.format(new Date(iso)) : '') };
  }, [lang, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const v = useContext(Ctx);
  if (!v) throw new Error('I18nProvider fehlt');
  return v;
}
