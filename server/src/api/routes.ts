import path from 'node:path';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { FACET_PARAMS, type FacetKey, type PublicConfig, type SortKey } from '../../../shared/types';
import { pickVersion } from '../catalog/build';
import type { DocumentService } from '../service';

type Query = Record<string, string | string[] | undefined>;

const list = (v: string | string[] | undefined): string[] =>
  (Array.isArray(v) ? v : v ? [v] : []).map((s) => s.trim()).filter(Boolean);
const one = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);

/** Dateiname für Downloads: Dokumentnummer_Titel_SPRACHE.pdf */
export function downloadName(id: string, title: string, lang: string, ext: string): string {
  const clean = (s: string) => s.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
  const t = clean(title);
  const base = t.toLowerCase().includes(id.toLowerCase()) ? t : `${clean(id)}_${t}`;
  return `${base}_${lang.toUpperCase()}${ext}`.slice(0, 180);
}

function contentDisposition(type: 'inline' | 'attachment', name: string): string {
  const ascii = name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7e]|"/g, '_');
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

export function registerRoutes(app: FastifyInstance, svc: DocumentService): void {
  const cfg = svc.cfg;

  app.get('/api/config', async (): Promise<PublicConfig> => ({
    appName: cfg.appName,
    facets: cfg.facets,
    languageLabels: cfg.languages.labels,
    fallback: cfg.languages.fallback,
    valueLabels: cfg.valueLabels,
    externalLinks: cfg.externalLinks,
    newDays: cfg.newDays,
  }));

  app.get('/api/search', async (req) => {
    const q = req.query as Query;
    const filters: Partial<Record<FacetKey, string[]>> = {};
    for (const [key, param] of Object.entries(FACET_PARAMS) as [FacetKey, string][]) {
      const values = list(q[param]);
      if (values.length) filters[key] = values;
    }
    const sort = one(q.sort);
    const ids = one(q.ids);
    const result = svc.query.search({
      q: one(q.q),
      filters,
      sort: sort === 'title' || sort === 'date' || sort === 'relevance' ? (sort as SortKey) : undefined,
      uiLang: one(q.ui) ?? 'de',
      offset: Number(one(q.offset) ?? 0) || 0,
      limit: Number(one(q.limit) ?? 50) || 50,
      ids: ids !== undefined ? ids.split(',').filter(Boolean) : undefined,
    });
    return { ...result, catalogVersion: svc.catalogVersion };
  });

  app.get('/api/docs/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const detail = svc.query.detail(id, one((req.query as Query).ui) ?? 'de');
    if (!detail) return reply.code(404).send({ error: 'not_found' });
    return detail;
  });

  /** Liefert PDF bzw. Video. Nie die Word-Datei. */
  app.get('/api/docs/:id/file', async (req, reply) => {
    const { id } = req.params as { id: string };
    const q = req.query as Query;
    const doc = svc.catalog.docs.get(id);
    if (!doc) return reply.code(404).send({ error: 'not_found' });
    const lang = one(q.lang);
    const v = lang ? doc.versions.get(lang) : pickVersion(doc, one(q.ui) ?? 'de', cfg.languages.fallback).version;
    if (!v) return reply.code(404).send({ error: 'language_not_found' });

    let file = await svc.pipeline.servablePath(v);
    if (!file) {
      // Sofort einplanen und kurz warten – meist ist das PDF dann schon da
      await svc.pipeline.request(v, v.mediaType === 'video' ? 0 : 25_000);
      file = await svc.pipeline.servablePath(v);
    }
    if (!file) {
      const st = svc.pipeline.status(v);
      return reply.code(st.status === 'error' ? 500 : 202).header('Retry-After', '3').send(st);
    }
    const ext = path.extname(file).toLowerCase();
    const name = downloadName(doc.id, v.title, v.lang, ext);
    reply.header('Content-Disposition', contentDisposition(one(q.download) ? 'attachment' : 'inline', name));
    reply.header('Cache-Control', 'private, max-age=60');
    return sendFile(reply, file);
  });

  app.get('/api/docs/:id/poster', async (req, reply) => {
    const { id } = req.params as { id: string };
    const doc = svc.catalog.docs.get(id);
    const v = doc && pickVersion(doc, one((req.query as Query).lang) ?? 'de', cfg.languages.fallback).version;
    if (!v || !svc.pipeline.status(v).hasPoster) return reply.code(404).send({ error: 'not_found' });
    return sendFile(reply, svc.pipeline.posterPath(v));
  });

  app.post('/api/docs/:id/retry', async (req, reply) => {
    const { id } = req.params as { id: string };
    const doc = svc.catalog.docs.get(id);
    const v = doc?.versions.get(one((req.query as Query).lang) ?? '');
    if (!v) return reply.code(404).send({ error: 'not_found' });
    svc.pipeline.retry(v);
    return { ok: true };
  });

  app.get('/api/review', async (req) => svc.review(one((req.query as Query).ui) ?? 'de'));

  /** Server-Sent Events: Oberfläche aktualisiert sich bei Änderungen am Bestand. */
  app.get('/api/events', (req, reply) => {
    reply.hijack();
    const res = reply.raw;
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    send('hello', { catalogVersion: svc.catalogVersion });
    const onCatalog = (v: number) => send('catalog', { catalogVersion: v });
    const onProgress = (s: unknown) => send('progress', s);
    const ping = setInterval(() => res.write(': ping\n\n'), 25_000);
    svc.on('catalog', onCatalog);
    svc.on('progress', onProgress);
    req.raw.on('close', () => {
      clearInterval(ping);
      svc.off('catalog', onCatalog);
      svc.off('progress', onProgress);
    });
  });
}

function sendFile(reply: FastifyReply, file: string) {
  return reply.sendFile(path.basename(file), path.dirname(file));
}
