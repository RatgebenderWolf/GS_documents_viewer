import crypto from 'node:crypto';
import path from 'node:path';
import type { MediaType } from '../../../shared/types';
import type { AppConfig } from '../config';
import { VIDEO_EXTENSIONS, type SourceItem, type SourceSnapshot } from '../source/types';
import { compareVersions, normalizeLanguage, parseDate, splitMulti } from './normalize';

/** Felder, die das Datenmodell direkt kennt. Alle weiteren gemappten Felder landen in `extra`. */
const CORE_FIELDS = new Set([
  'file', 'path', 'docId', 'title', 'language', 'category', 'mediaType', 'workplaces',
  'productGroups', 'products', 'version', 'status', 'modified', 'validFrom',
]);

export interface CatalogVersion {
  /** Cache-Schlüssel: ändert sich, sobald sich die Datei ändert. */
  key: string;
  lang: string;
  title: string;
  version?: string;
  modified?: string;
  validFrom?: string;
  mediaType: MediaType;
  item: SourceItem;
}

export interface CatalogDoc {
  id: string;
  category?: string;
  mediaType: MediaType;
  workplaces: string[];
  productGroups: string[];
  products: string[];
  versions: Map<string, CatalogVersion>; // je Sprache genau die aktuelle Hauptversion
  modified?: string;
  validFrom?: string;
  extra: Record<string, string>;
}

export interface Catalog {
  docs: Map<string, CatalogDoc>;
  hidden: { file: string; docId?: string; reason: string }[];
  rowsWithoutFile: SourceSnapshot['rowsWithoutFile'];
  filesWithoutMetadata: string[];
}

export function cacheKey(item: SourceItem): string {
  return crypto.createHash('sha1').update(`${item.ref}|${item.size}|${item.modifiedMs}`).digest('hex').slice(0, 20);
}

/** Prüft, ob ein Eintrag eine gültige Hauptversion ist. Gibt den Grund zurück, falls nicht. */
export function majorVersionProblem(fields: Record<string, string>, cfg: AppConfig['majorVersion']): string | undefined {
  const allowed = cfg.allowedStatus ?? [];
  if (allowed.length) {
    const status = fields.status?.trim();
    if (!status) return 'kein Status';
    if (!allowed.some((a) => a.toLowerCase() === status.toLowerCase())) return `Status "${status}"`;
  }
  if (cfg.versionPattern && fields.version && !new RegExp(cfg.versionPattern).test(fields.version.trim()))
    return `Nebenversion ${fields.version}`;
  return undefined;
}

function deriveId(item: SourceItem, langPattern?: string): string {
  let base = item.fileName;
  if (langPattern) base = base.replace(new RegExp(langPattern), '');
  return path.parse(base).name.trim();
}

export function buildCatalog(snapshot: SourceSnapshot, cfg: AppConfig): Catalog {
  const hidden: Catalog['hidden'] = [];
  const m = cfg.mapping;
  const langPattern = cfg.languages.fileNamePattern;

  // 1) Einträge prüfen und je (Dokument, Sprache) die höchste gültige Hauptversion wählen
  const best = new Map<string, Map<string, { v: CatalogVersion; fields: Record<string, string> }>>();
  for (const item of snapshot.items) {
    const f = item.fields;
    const problem = majorVersionProblem(f, cfg.majorVersion);
    if (problem) {
      hidden.push({ file: item.ref, docId: f.docId, reason: problem });
      continue;
    }
    const fromName = langPattern ? item.fileName.match(new RegExp(langPattern))?.[1] : undefined;
    const lang =
      normalizeLanguage(f.language, cfg.languages.aliases) ?? normalizeLanguage(fromName, cfg.languages.aliases) ?? 'de';
    const id = (f.docId?.trim() || deriveId(item, langPattern)).replace(/[/\\?#]/g, '-');
    const isVideo = /video/i.test(f.mediaType ?? '') || VIDEO_EXTENSIONS.includes(item.extension);
    const v: CatalogVersion = {
      key: cacheKey(item),
      lang,
      title: f.title?.trim() || path.parse(item.fileName).name,
      version: f.version?.trim(),
      modified: parseDate(f.modified) ?? new Date(item.modifiedMs).toISOString(),
      validFrom: parseDate(f.validFrom),
      mediaType: isVideo ? 'video' : 'document',
      item,
    };
    const perLang = best.get(id) ?? new Map();
    best.set(id, perLang);
    const prev = perLang.get(lang);
    if (!prev || compareVersions(v.version, prev.v.version) > 0) {
      if (prev) hidden.push({ file: prev.v.item.ref, docId: id, reason: `ersetzt durch Version ${v.version}` });
      perLang.set(lang, { v, fields: f });
    } else {
      hidden.push({ file: item.ref, docId: id, reason: `ältere Version ${v.version ?? ''}`.trim() });
    }
  }

  // 2) Sprachfassungen zu Dokumenten zusammenfassen
  const docs = new Map<string, CatalogDoc>();
  for (const [id, perLang] of best) {
    const entries = [...perLang.values()];
    // Metadaten der deutschen Fassung bevorzugen, Mehrfachwerte über alle Fassungen vereinigen
    const primary = perLang.get('de') ?? perLang.get('en') ?? entries[0];
    const union = (field: string) =>
      [...new Set(entries.flatMap((e) => splitMulti(e.fields[field], m[field]?.multi)))].sort((a, b) => a.localeCompare(b, 'de'));
    const extra: Record<string, string> = {};
    for (const [k, val] of Object.entries(primary.fields)) if (!CORE_FIELDS.has(k) && val) extra[k] = val;
    const dates = entries.map((e) => e.v.modified).filter(Boolean) as string[];
    docs.set(id, {
      id,
      category: primary.fields.category?.trim() || undefined,
      mediaType: primary.v.mediaType,
      workplaces: union('workplaces'),
      productGroups: union('productGroups'),
      products: union('products'),
      versions: new Map(entries.map((e) => [e.v.lang, e.v])),
      modified: dates.sort().at(-1),
      validFrom: primary.v.validFrom,
      extra,
    });
  }
  return { docs, hidden, rowsWithoutFile: snapshot.rowsWithoutFile, filesWithoutMetadata: snapshot.filesWithoutMetadata };
}

/** Fassung in Wunschsprache, sonst entlang der Fallback-Kette, sonst die erste. */
export function pickVersion(doc: CatalogDoc, lang: string, fallback: string[]): { version: CatalogVersion; isFallback: boolean } {
  const direct = doc.versions.get(lang);
  if (direct) return { version: direct, isFallback: false };
  for (const l of fallback) {
    const v = doc.versions.get(l);
    if (v) return { version: v, isFallback: true };
  }
  return { version: [...doc.versions.values()][0], isFallback: true };
}
