import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { ReviewReport } from '../../../shared/types';
import { useI18n } from '../i18n';
import { api } from '../lib/api';
import { useApp } from '../lib/app-context';

/** Prüfansicht für Redaktion/Administration (Nice-to-have aus 4.2). */
export function ReviewPage() {
  const { t, lang } = useI18n();
  const { catalogVersion, progressTick } = useApp();
  const [r, setR] = useState<ReviewReport>();
  useEffect(() => {
    api.review(lang).then(setR, () => {});
  }, [lang, catalogVersion, progressTick]);
  if (!r) return null;

  const section = (title: string, count: number, body: ReactNode) => (
    <section>
      <h2>
        {title} ({count})
      </h2>
      {count ? body : <p className="muted">{t('review.none')}</p>}
    </section>
  );
  const docLink = (id: string) => <Link to={`/d/${encodeURIComponent(id)}`}>{id}</Link>;

  return (
    <>
      <h1>{t('review.title')}</h1>
      <p className="muted">{t('review.intro')}</p>
      <div className="stats">
        {[
          [t('review.documents'), r.totals.documents],
          [t('review.versions'), r.totals.versions],
          [t('review.videos'), r.totals.videos],
          [t('review.hidden'), r.totals.hidden],
          [t('review.pdfReady'), r.conversion.ready],
          [t('review.pdfPending'), r.conversion.pending],
          [t('review.pdfError'), r.conversion.error],
        ].map(([k, v]) => (
          <div key={k} className="card stat">
            <b>{v}</b>
            {k}
          </div>
        ))}
      </div>

      {section(t('review.missing'), r.missingGermanOrEnglish.length,
        <table className="review-table">
          <tbody>
            {r.missingGermanOrEnglish.map((m) => (
              <tr key={m.id}>
                <td>{docLink(m.id)}</td>
                <td>{m.title}</td>
                <td>{m.languages.map((l) => l.toUpperCase()).join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>,
      )}
      {section(t('review.conversionErrors'), r.conversionErrors.length,
        <table className="review-table">
          <tbody>
            {r.conversionErrors.map((e) => (
              <tr key={e.id + e.lang}>
                <td>{docLink(e.id)}</td>
                <td>{e.lang.toUpperCase()}</td>
                <td className="error-text">{e.error}</td>
              </tr>
            ))}
          </tbody>
        </table>,
      )}
      {section(t('review.hiddenItems'), r.hiddenItems.length,
        <table className="review-table">
          <thead>
            <tr>
              <th>{t('review.file')}</th>
              <th>{t('doc.number')}</th>
              <th>{t('review.reason')}</th>
            </tr>
          </thead>
          <tbody>
            {r.hiddenItems.map((h) => (
              <tr key={h.file}>
                <td>{h.file}</td>
                <td>{h.docId}</td>
                <td>{h.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>,
      )}
      {section(t('review.rowsWithoutFile'), r.rowsWithoutFile.length,
        <ul>{r.rowsWithoutFile.map((x) => <li key={x.file}>{x.file}{x.docId ? ` (${x.docId})` : ''}</li>)}</ul>,
      )}
      {section(t('review.filesWithoutMetadata'), r.filesWithoutMetadata.length,
        <ul>{r.filesWithoutMetadata.map((f) => <li key={f}>{f}</li>)}</ul>,
      )}
    </>
  );
}
