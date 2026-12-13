import { Link } from 'react-router-dom';
import type { DocSummary } from '../../../shared/types';
import { useI18n } from '../i18n';
import { useApp } from '../lib/app-context';
import { userStore, useFavorites } from '../lib/user-store';
import { Icon } from './Icon';

/** Text mit [[Treffer]]-Markierungen sicher als <mark> darstellen (kein innerHTML). */
export function Highlighted({ text }: { text: string }) {
  const parts = text.split(/\[\[|\]\]/);
  return (
    <>
      {parts.map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : <span key={i}>{p}</span>))}
    </>
  );
}

export function FavoriteButton({ id }: { id: string }) {
  const { t } = useI18n();
  const fav = useFavorites().includes(id);
  const label = fav ? t('doc.favorite.remove') : t('doc.favorite.add');
  return (
    <button className="btn btn-ghost btn-icon fav" aria-pressed={fav} aria-label={label} title={label} onClick={() => userStore.toggleFavorite(id)}>
      <Icon name={fav ? 'star-filled' : 'star'} />
    </button>
  );
}

export function ResultItem({ doc, linkLang }: { doc: DocSummary; linkLang?: string }) {
  const { t, formatDate } = useI18n();
  const { label, langLabel } = useApp();
  const tags = [...doc.workplaces, ...doc.products].map((v) => label(v)).join(' · ');
  return (
    <li className="card result">
      <div className="result-type" aria-hidden>
        <Icon name={doc.mediaType === 'video' ? 'video' : 'doc'} />
      </div>
      <div className="result-body">
        <Link className="result-title" to={`/d/${encodeURIComponent(doc.id)}${linkLang ? `?lang=${linkLang}` : ''}`}>
          {doc.title}
        </Link>
        <div className="result-meta">
          {doc.category && <span className="badge">{label(doc.category, 'category')}</span>}
          {doc.isNew && <span className="badge badge-new">{t('doc.new')}</span>}
          <span>{doc.id}</span>
          {doc.modified && <span>{formatDate(doc.modified)}</span>}
          <span aria-label={t('doc.languages')}>
            {doc.languages.map((l) => (
              <span key={l} className="badge badge-lang" title={langLabel(l)} style={{ marginRight: 4 }}>
                {l.toUpperCase()}
              </span>
            ))}
          </span>
        </div>
        {tags && <div className="result-tags">{tags}</div>}
        {doc.snippet && (
          <p className="result-snippet">
            <span className="sr-only">{t('search.matchIn', { lang: langLabel(doc.snippetLang ?? '') })}: </span>
            <Highlighted text={doc.snippet} />
          </p>
        )}
      </div>
      <FavoriteButton id={doc.id} />
    </li>
  );
}
