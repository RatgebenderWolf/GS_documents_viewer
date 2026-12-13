import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { DocDetail } from '../../../shared/types';
import { Icon } from '../components/Icon';
import { PdfViewer, printPdf } from '../components/PdfViewer';
import { FavoriteButton } from '../components/ResultItem';
import { useI18n } from '../i18n';
import { api, permalink } from '../lib/api';
import { useApp } from '../lib/app-context';
import { userStore } from '../lib/user-store';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback (z. B. http im lokalen Netz, kein "secure context")
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0;';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

/**
 * Dokumentansicht unter festem Link /d/<Dokumentnummer>[?lang=xx].
 * Der Link zeigt immer auf die aktuelle Hauptversion.
 */
export function DocumentPage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { t, lang: uiLang, formatDate } = useI18n();
  const { config, catalogVersion, progressTick, label, langLabel, toast } = useApp();
  const [doc, setDoc] = useState<DocDetail | null>();
  const [blob, setBlob] = useState<Blob>();

  const pending = doc?.versions.some((v) => v.status === 'pending' || v.status === 'converting');
  useEffect(() => {
    const ctrl = new AbortController();
    api.doc(id, uiLang, ctrl.signal).then(setDoc, (err) => err.name !== 'AbortError' && setDoc(null));
    return () => ctrl.abort();
    // progressTick nur relevant, solange noch etwas umgewandelt wird
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, uiLang, catalogVersion, pending ? progressTick : 0]);

  useEffect(() => {
    if (doc) userStore.addRecent(doc.id);
  }, [doc?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (doc === undefined) return <p className="muted">{t('doc.loading')}</p>;
  if (doc === null)
    return (
      <div className="card empty">
        <p>{t('doc.notFound')}</p>
        <Link className="btn" to="/search">
          {t('nav.search')}
        </Link>
      </div>
    );

  // Sprachwahl: ?lang= > Oberflächensprache > Fallback-Kette (en, de) > erste vorhandene
  const requested = params.get('lang') ?? uiLang;
  const available = doc.languages;
  const shownLang = available.includes(requested)
    ? requested
    : [...config.fallback, ...available].find((l) => available.includes(l))!;
  const isFallback = shownLang !== requested;
  const version = doc.versions.find((v) => v.lang === shownLang)!;
  const fileUrl = api.fileUrl(doc.id, shownLang);
  const isVideo = doc.mediaType === 'video';

  const chooseLang = (l: string) => {
    const next = new URLSearchParams(params);
    next.set('lang', l);
    setParams(next, { replace: true });
  };
  const copy = async (url: string) => toast((await copyText(url)) ? t('doc.linkCopied') : t('doc.linkCopyFailed', { url }));

  const metaRow = (key: string, value?: string | string[], facet?: Parameters<typeof label>[1]) => {
    const v = Array.isArray(value) ? value.map((x) => label(x, facet)).join(', ') : value;
    return v ? (
      <div key={key}>
        <dt>{key}</dt>
        <dd>{v}</dd>
      </div>
    ) : null;
  };

  return (
    <article>
      <div className="doc-head">
        <button className="btn btn-icon" onClick={() => (history.length > 1 ? navigate(-1) : navigate('/search'))} aria-label={t('doc.back')} title={t('doc.back')}>
          <Icon name="back" />
        </button>
        <h1>
          {version.title}
          {doc.isNew && (
            <span className="badge badge-new" style={{ marginLeft: 10, verticalAlign: 'middle' }}>
              {t('doc.new')}
            </span>
          )}
        </h1>
        <div className="doc-actions">
          <a className="btn btn-primary" href={api.fileUrl(doc.id, shownLang, true)} download>
            <Icon name="download" />
            {isVideo ? t('doc.downloadVideo') : t('doc.download')}
          </a>
          {!isVideo && (
            <button className="btn" onClick={() => printPdf(blob, fileUrl)} disabled={version.status !== 'ready' && !blob}>
              <Icon name="print" />
              {t('doc.print')}
            </button>
          )}
          <button className="btn" onClick={() => copy(permalink(doc.id))}>
            <Icon name="link" />
            {t('doc.copyLink')}
          </button>
          <FavoriteButton id={doc.id} />
        </div>
      </div>

      <div className="lang-switch" role="group" aria-label={t('doc.chooseLanguage')}>
        <span className="muted" style={{ marginRight: 4 }}>
          {t('doc.chooseLanguage')}:
        </span>
        {available.map((l) => (
          <button key={l} aria-pressed={l === shownLang} onClick={() => chooseLang(l)} title={langLabel(l)} lang={l}>
            {l.toUpperCase()}
          </button>
        ))}
      </div>
      {isFallback && (
        <p className="notice" role="status">
          <Icon name="info" />
          <span>{t('doc.fallback', { wanted: langLabel(requested), shown: langLabel(shownLang) })}</span>
        </p>
      )}

      <div className="doc-layout">
        <div>
          {isVideo ? (
            <div className="video-wrap">
              <video
                key={fileUrl}
                controls
                playsInline
                preload="metadata"
                src={fileUrl}
                poster={version.hasPoster ? api.posterUrl(doc.id, shownLang) : undefined}
                aria-label={version.title}
              />
            </div>
          ) : (
            <PdfViewer url={fileUrl} onBlob={setBlob} onRetry={() => void api.retry(doc.id, shownLang)} />
          )}
        </div>
        <aside className="card doc-aside" aria-label={t('doc.metadata')}>
          <dl>
            {metaRow(t('doc.number'), doc.id)}
            {metaRow(t('facet.category'), doc.category ? label(doc.category, 'category') : undefined)}
            {metaRow(t('facet.mediaType'), t(`type.${doc.mediaType}`))}
            {metaRow(t('facet.workplaces'), doc.workplaces)}
            {metaRow(t('facet.productGroups'), doc.productGroups)}
            {metaRow(t('facet.products'), doc.products)}
            {metaRow(t('doc.version'), version.version)}
            {metaRow(t('doc.validFrom'), formatDate(version.validFrom))}
            {metaRow(t('doc.modified'), formatDate(version.modified))}
            {metaRow(t('doc.languages'), available.map(langLabel).join(', '))}
            {Object.entries(doc.extra).map(([k, v]) => metaRow(k, v))}
          </dl>
          <p style={{ marginBottom: 0 }}>
            <button className="btn btn-ghost" style={{ paddingLeft: 0 }} onClick={() => copy(permalink(doc.id, shownLang))}>
              <Icon name="link" />
              {t('doc.copyLink')} ({shownLang.toUpperCase()})
            </button>
          </p>
        </aside>
      </div>
    </article>
  );
}
