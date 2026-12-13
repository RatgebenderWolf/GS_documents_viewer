import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FACET_PARAMS, type DocSummary, type FacetKey, type SearchResponse } from '../../../shared/types';
import { FilterPanel } from '../components/FilterPanel';
import { Icon } from '../components/Icon';
import { ResultItem } from '../components/ResultItem';
import { SearchBox } from '../components/SearchBox';
import { useI18n } from '../i18n';
import { api } from '../lib/api';
import { useApp } from '../lib/app-context';

const PAGE = 50;

/**
 * Suche + Filter. Der gesamte Zustand steht in der URL (teilbar, Lesezeichen,
 * später QR-Codes am Arbeitsplatz), z. B. /search?cat=Sanierungsanleitung&wp=Reinigung
 */
export function SearchPage() {
  const { t, lang } = useI18n();
  const { catalogVersion, label, config } = useApp();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [data, setData] = useState<SearchResponse>();
  const [items, setItems] = useState<DocSummary[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [error, setError] = useState(false);
  const paramString = params.toString();

  // Suchfeld -> URL (verzögert, damit nicht jeder Tastendruck einen Verlaufseintrag erzeugt)
  useEffect(() => {
    const current = params.get('q') ?? '';
    if (q.trim() === current.trim()) return;
    const timer = setTimeout(() => {
      const next = new URLSearchParams(params);
      if (q.trim()) next.set('q', q.trim());
      else next.delete('q');
      setParams(next, { replace: true });
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  // URL -> Suchfeld (z. B. Zurück-Taste)
  useEffect(() => {
    const current = params.get('q') ?? '';
    if (current.trim() !== q.trim()) setQ(current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramString]);

  useEffect(() => {
    const ctrl = new AbortController();
    const p = new URLSearchParams(paramString);
    p.set('limit', String(PAGE));
    api.search(p, lang, ctrl.signal).then(
      (res) => {
        setData(res);
        setItems(res.items);
        setError(false);
      },
      (err) => err.name !== 'AbortError' && setError(true),
    );
    return () => ctrl.abort();
  }, [paramString, lang, catalogVersion]);

  const loadMore = async () => {
    setLoadingMore(true);
    const p = new URLSearchParams(paramString);
    p.set('offset', String(items.length));
    p.set('limit', String(PAGE));
    try {
      const res = await api.search(p, lang);
      setItems((prev) => [...prev, ...res.items]);
    } finally {
      setLoadingMore(false);
    }
  };

  const toggle = (facet: FacetKey, value: string) => {
    const key = FACET_PARAMS[facet];
    const next = new URLSearchParams(params);
    const values = next.getAll(key);
    next.delete(key);
    for (const v of values.includes(value) ? values.filter((x) => x !== value) : [...values, value]) next.append(key, v);
    setParams(next);
  };

  const active = useMemo(
    () =>
      config.facets.flatMap((facet) => params.getAll(FACET_PARAMS[facet]).map((value) => ({ facet, value }))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paramString, config.facets],
  );

  const reset = () => {
    const next = new URLSearchParams();
    if (params.get('q')) next.set('q', params.get('q')!);
    if (params.get('sort')) next.set('sort', params.get('sort')!);
    setParams(next);
  };

  const sort = params.get('sort') ?? (params.get('q') ? 'relevance' : 'title');
  const langFilter = params.getAll(FACET_PARAMS.language);
  const valueLabel = (facet: FacetKey, v: string) => (facet === 'mediaType' ? t(`type.${v}`) : label(v, facet));
  const total = data?.total ?? 0;

  return (
    <>
      <div style={{ marginBottom: 16 }}>
        <SearchBox value={q} onChange={setQ} large autoFocus={!params.toString()} />
      </div>
      <div className="search-layout">
        <FilterPanel
          facets={data?.facets ?? {}}
          selected={Object.fromEntries(config.facets.map((f) => [f, params.getAll(FACET_PARAMS[f])]))}
          onToggle={toggle}
          onReset={reset}
          hasActive={active.length > 0}
          open={drawer}
          onClose={() => setDrawer(false)}
          total={total}
        />
        <section aria-live="polite" aria-busy={!data}>
          <div className="results-head">
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <button className="btn filter-toggle" onClick={() => setDrawer(true)} aria-expanded={drawer}>
                <Icon name="filter" />
                {t('filters.show')}
                {active.length > 0 && <span className="badge">{active.length}</span>}
              </button>
              <strong>{data ? (total === 1 ? t('search.results.one') : t('search.results', { count: total })) : '…'}</strong>
            </div>
            <label>
              <span className="sr-only">{t('search.sort')}</span>
              <select
                value={sort}
                onChange={(e) => {
                  const next = new URLSearchParams(params);
                  next.set('sort', e.target.value);
                  setParams(next, { replace: true });
                }}
              >
                {params.get('q') && <option value="relevance">{t('sort.relevance')}</option>}
                <option value="title">{t('sort.title')}</option>
                <option value="date">{t('sort.date')}</option>
              </select>
            </label>
          </div>

          {active.length > 0 && (
            <div className="chips">
              {active.map(({ facet, value }) => (
                <button key={facet + value} className="chip" onClick={() => toggle(facet, value)} aria-label={t('filters.remove', { value: valueLabel(facet, value) })}>
                  <span>{valueLabel(facet, value)}</span>
                  <span className="x">
                    <Icon name="close" />
                  </span>
                </button>
              ))}
              <button className="chip chip-reset" onClick={reset}>
                {t('filters.reset')}
              </button>
            </div>
          )}

          {error && <p className="error-text">{t('error.generic')}</p>}
          {data && items.length === 0 && <div className="card empty">{t('search.none')}</div>}
          <ul className="result-list">
            {items.map((d) => (
              <ResultItem key={d.id} doc={d} linkLang={langFilter.length === 1 && d.languages.includes(langFilter[0]) ? langFilter[0] : undefined} />
            ))}
          </ul>
          {items.length < total && (
            <div className="load-more">
              <button className="btn" onClick={loadMore} disabled={loadingMore}>
                {t('search.loadMore')}
              </button>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

