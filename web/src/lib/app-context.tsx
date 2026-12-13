import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { FacetKey, PublicConfig } from '../../../shared/types';
import { useI18n } from '../i18n';
import { api } from './api';

interface AppState {
  config: PublicConfig;
  /** Steigt, wenn sich der Bestand auf dem Server ändert – Seiten laden dann neu. */
  catalogVersion: number;
  /** Steigt bei Fortschritt der PDF-Umwandlung. */
  progressTick: number;
  /** Anzeigename eines Metadaten-Werts (Übersetzung aus der Konfiguration). */
  label: (value: string, facet?: FacetKey) => string;
  langLabel: (code: string) => string;
  toast: (msg: string) => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const { lang, t } = useI18n();
  const [config, setConfig] = useState<PublicConfig>();
  const [error, setError] = useState(false);
  const [catalogVersion, setCatalogVersion] = useState(0);
  const [progressTick, setProgressTick] = useState(0);
  const [toastMsg, setToastMsg] = useState<string>();

  useEffect(() => {
    api.config().then(setConfig, () => setError(true));
  }, []);

  useEffect(() => {
    if (config) document.title = config.appName;
  }, [config]);

  // Live-Aktualisierung per Server-Sent Events
  useEffect(() => {
    const es = new EventSource('/api/events');
    let first: number | undefined;
    es.addEventListener('hello', (e) => (first = JSON.parse((e as MessageEvent).data).catalogVersion));
    es.addEventListener('catalog', (e) => {
      const v = JSON.parse((e as MessageEvent).data).catalogVersion as number;
      setCatalogVersion(v);
      if (first !== undefined && v > first) setToastMsg(t('updated'));
    });
    es.addEventListener('progress', () => setProgressTick((n) => n + 1));
    return () => es.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(undefined), 3500);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  const label = useCallback(
    (value: string, facet?: FacetKey) => {
      if (!config) return value;
      if (facet === 'language') return config.languageLabels[value] ?? value.toUpperCase();
      return config.valueLabels[lang]?.[value] ?? value;
    },
    [config, lang],
  );
  const langLabel = useCallback((code: string) => config?.languageLabels[code] ?? code.toUpperCase(), [config]);

  if (error) return <div className="empty">{t('error.generic')}</div>;
  if (!config) return null;
  return (
    <Ctx.Provider value={{ config, catalogVersion, progressTick, label, langLabel, toast: setToastMsg }}>
      {children}
      {toastMsg && (
        <div className="toast" role="status">
          {toastMsg}
        </div>
      )}
    </Ctx.Provider>
  );
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('AppProvider fehlt');
  return v;
}
