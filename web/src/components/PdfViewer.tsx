import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { Icon } from './Icon';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

type PDFDoc = pdfjs.PDFDocumentProxy;
type State =
  | { kind: 'loading' }
  | { kind: 'converting' }
  | { kind: 'error'; message?: string }
  | { kind: 'ready'; pdf: PDFDoc; blob: Blob };

/**
 * PDF-Anzeige mit PDF.js (lokal gebündelt). Funktioniert auch auf iOS/Android,
 * wo eingebettete PDFs im iframe nicht zuverlässig angezeigt werden.
 * Liefert der Server 202 (PDF wird noch erstellt), wird nachgefragt.
 */
export function PdfViewer({ url, onBlob, onRetry }: { url: string; onBlob?: (b: Blob | undefined) => void; onRetry?: () => void }) {
  const { t } = useI18n();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(0);
  const [current, setCurrent] = useState(1);
  const pagesRef = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let loaded: PDFDoc | undefined;
    const ctrl = new AbortController();
    setState((s) => (s.kind === 'converting' ? s : { kind: 'loading' }));
    onBlob?.(undefined);
    (async () => {
      try {
        const res = await fetch(url, { signal: ctrl.signal });
        if (res.status === 202) {
          if (!cancelled) setState({ kind: 'converting' });
          timer = setTimeout(() => !cancelled && setAttempt((a) => a + 1), 3000);
          return;
        }
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          if (!cancelled) setState({ kind: 'error', message: body.error });
          return;
        }
        const blob = await res.blob();
        const pdf = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
        loaded = pdf;
        if (cancelled) return void pdf.loadingTask.destroy();
        setState({ kind: 'ready', pdf, blob });
        setCurrent(1);
        onBlob?.(blob);
      } catch (err) {
        if (!cancelled && (err as Error).name !== 'AbortError') setState({ kind: 'error', message: (err as Error).message });
      }
    })();
    return () => {
      cancelled = true;
      ctrl.abort();
      clearTimeout(timer);
      void loaded?.loadingTask.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, attempt]);

  // Verfügbare Breite beobachten (Drehen des Tablets, Fenstergröße)
  useLayoutEffect(() => {
    const el = pagesRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth - 24));
    ro.observe(el);
    setWidth(el.clientWidth - 24);
    return () => ro.disconnect();
  }, [state.kind]);

  const pages = state.kind === 'ready' ? state.pdf.numPages : 0;

  return (
    <div className="pdf-viewer">
      {state.kind === 'ready' && (
        <div className="pdf-toolbar">
          <span aria-live="polite">{t('doc.page', { page: current, pages })}</span>
          <span className="spacer" />
          <button className="btn btn-icon" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} aria-label={t('doc.zoomOut')} title={t('doc.zoomOut')}>
            <Icon name="minus" />
          </button>
          <button className="btn" onClick={() => setZoom(1)} title={t('doc.fitWidth')} aria-label={t('doc.fitWidth')}>
            {Math.round(zoom * 100)} %
          </button>
          <button className="btn btn-icon" onClick={() => setZoom((z) => Math.min(4, z + 0.25))} aria-label={t('doc.zoomIn')} title={t('doc.zoomIn')}>
            <Icon name="plus" />
          </button>
        </div>
      )}
      <div className="pdf-pages" ref={pagesRef}>
        {state.kind === 'loading' && <div className="pdf-status">{t('doc.loading')}</div>}
        {state.kind === 'converting' && (
          <div className="pdf-status" role="status">
            {t('doc.converting')}
          </div>
        )}
        {state.kind === 'error' && (
          <div className="pdf-status" role="alert">
            <p>{t('doc.convertError')}</p>
            {onRetry && (
              <button className="btn" onClick={() => (onRetry(), setAttempt((a) => a + 1))}>
                {t('doc.retry')}
              </button>
            )}
          </div>
        )}
        {state.kind === 'ready' &&
          width > 0 &&
          Array.from({ length: pages }, (_, i) => (
            <PdfPage key={i} pdf={state.pdf} number={i + 1} width={width * zoom} onVisible={setCurrent} />
          ))}
      </div>
    </div>
  );
}

/** Eine Seite: Platzhalter in richtiger Größe, gerendert erst wenn sichtbar. */
function PdfPage({ pdf, number, width, onVisible }: { pdf: PDFDoc; number: number; width: number; onVisible: (n: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [page, setPage] = useState<pdfjs.PDFPageProxy>();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let alive = true;
    pdf.getPage(number).then((p) => alive && setPage(p));
    return () => {
      alive = false;
    };
  }, [pdf, number]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setVisible(true);
          if (e.intersectionRatio > 0.4) onVisible(number);
        }
      },
      { rootMargin: '400px 0px', threshold: [0, 0.4] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [number, onVisible]);

  const base = page?.getViewport({ scale: 1 });
  const scale = base ? width / base.width : 1;
  const height = base ? base.height * scale : width * 1.414;

  useEffect(() => {
    if (!page || !visible || !canvasRef.current) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const viewport = page.getViewport({ scale: scale * dpr });
    const canvas = canvasRef.current;
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const task = page.render({ canvas, viewport });
    task.promise.catch(() => {});
    return () => task.cancel();
  }, [page, visible, scale]);

  return (
    <div ref={ref} className="pdf-page" style={{ width, height }}>
      {visible && <canvas ref={canvasRef} />}
    </div>
  );
}

/** Drucken: am PC über ein unsichtbares iframe, auf Mobilgeräten PDF im neuen Tab öffnen. */
export function printPdf(blob: Blob | undefined, fallbackUrl: string): void {
  const mobile = /iPad|iPhone|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
  if (!blob || mobile) {
    window.open(fallbackUrl, '_blank', 'noopener');
    return;
  }
  const objectUrl = URL.createObjectURL(blob);
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  iframe.src = objectUrl;
  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      window.open(fallbackUrl, '_blank', 'noopener');
    }
  };
  document.body.appendChild(iframe);
  setTimeout(() => {
    iframe.remove();
    URL.revokeObjectURL(objectUrl);
  }, 60_000);
}
