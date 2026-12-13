import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FACET_PARAMS, type DocSummary, type SearchResponse } from '../../../shared/types';
import { Icon } from '../components/Icon';
import { SearchBox } from '../components/SearchBox';
import { useI18n } from '../i18n';
import { api } from '../lib/api';
import { useApp } from '../lib/app-context';
import { useFavorites, useRecent } from '../lib/user-store';

/** Lädt Kurzinfos zu einer Liste von IDs (Merkliste, Verlauf) in deren Reihenfolge. */
export function useDocsByIds(ids: string[], limit?: number): DocSummary[] | undefined {
  const { lang } = useI18n();
  const { catalogVersion } = useApp();
  const [docs, setDocs] = useState<DocSummary[]>();
  const key = ids.slice(0, limit).join(',');
  useEffect(() => {
    if (!key) return setDocs([]);
    api.search(new URLSearchParams({ ids: key, limit: '200' }), lang).then((r) => setDocs(r.items), () => setDocs([]));
  }, [key, lang, catalogVersion]);
  return docs;
}

export function MiniList({ docs, empty }: { docs?: DocSummary[]; empty: string }) {
  const { formatDate } = useI18n();
  if (!docs) return null;
  if (!docs.length) return <p className="muted">{empty}</p>;
  return (
    <ul className="mini-list card">
      {docs.map((d) => (
        <li key={d.id}>
          <Link to={`/d/${encodeURIComponent(d.id)}`}>
            <Icon name={d.mediaType === 'video' ? 'video' : 'doc'} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span>{d.title}</span>
              <br />
              <span className="sub">
                {d.id} · {formatDate(d.modified)}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ExternalLinks() {
  const { lang } = useI18n();
  const { config } = useApp();
  if (!config.externalLinks.length) return null;
  return (
    <div className="ext-links">
      {config.externalLinks.map((l) => (
        <a key={l.url} className="btn" href={l.url} target="_blank" rel="noopener noreferrer">
          <Icon name={l.icon ?? 'external'} />
          {l.label[lang] ?? l.label.de ?? l.url}
          <Icon name="external" />
        </a>
      ))}
    </div>
  );
}

export function HomePage() {
  const { t, lang } = useI18n();
  const { catalogVersion, label } = useApp();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [overview, setOverview] = useState<SearchResponse>();
  const [changed, setChanged] = useState<DocSummary[]>();
  const favorites = useDocsByIds(useFavorites(), 6);
  const recent = useDocsByIds(useRecent(), 6);

  useEffect(() => {
    api.search(new URLSearchParams({ limit: '1' }), lang).then(setOverview, () => {});
    api.search(new URLSearchParams({ sort: 'date', limit: '6' }), lang).then((r) => setChanged(r.items), () => {});
  }, [lang, catalogVersion]);

  const tiles = (facet: 'category' | 'workplaces') =>
    (overview?.facets[facet] ?? []).map((v) => (
      <Link key={v.value} className="tile" to={`/search?${FACET_PARAMS[facet]}=${encodeURIComponent(v.value)}`}>
        <span>{label(v.value, facet)}</span>
        <span className="count">{v.count}</span>
      </Link>
    ));

  return (
    <>
      <section className="hero">
        <h1>{t('home.title')}</h1>
        <p className="muted" style={{ marginTop: 0 }}>
          {t('home.intro')}
        </p>
        <SearchBox value={q} onChange={setQ} large onSubmit={() => navigate(`/search${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`)} />
      </section>

      <h2>{t('home.workplaces')}</h2>
      <div className="tiles">{tiles('workplaces')}</div>

      <h2>{t('home.categories')}</h2>
      <div className="tiles">{tiles('category')}</div>

      <h2>{t('home.links')}</h2>
      <ExternalLinks />

      <div className="home-cols">
        <section>
          <h2>{t('home.favorites')}</h2>
          <MiniList docs={favorites} empty={t('home.noFavorites')} />
        </section>
        <section>
          <h2>{t('home.recent')}</h2>
          <MiniList docs={recent} empty={t('home.noRecent')} />
        </section>
        <section>
          <h2>{t('home.changed')}</h2>
          <MiniList docs={changed} empty="" />
          <p>
            <Link to="/search?sort=date">{t('home.showAll')}</Link>
          </p>
        </section>
      </div>
    </>
  );
}
