import type { DocDetail, DocSummary, FacetKey, FacetValue, LanguageVersion, SortKey } from '../../../shared/types';
import type { AppConfig } from '../config';
import { pickVersion, type Catalog, type CatalogDoc } from './build';
import { makeSnippet, type SearchIndex } from './index-db';

export interface SearchParams {
  q?: string;
  filters: Partial<Record<FacetKey, string[]>>;
  sort?: SortKey;
  uiLang: string;
  offset?: number;
  limit?: number;
  ids?: string[];
}

/** Werte eines Dokuments je Facette. */
export function facetValues(doc: CatalogDoc, key: FacetKey): string[] {
  switch (key) {
    case 'category':
      return doc.category ? [doc.category] : [];
    case 'mediaType':
      return [doc.mediaType];
    case 'language':
      return [...doc.versions.keys()];
    default:
      return doc[key];
  }
}

/** UND zwischen Facetten, ODER innerhalb einer Facette. `except` wird ignoriert (für Facettenzählung). */
function matches(doc: CatalogDoc, filters: SearchParams['filters'], except?: FacetKey): boolean {
  for (const [key, values] of Object.entries(filters) as [FacetKey, string[]][]) {
    if (key === except || !values?.length) continue;
    const own = facetValues(doc, key);
    if (!values.some((v) => own.includes(v))) return false;
  }
  return true;
}

export interface StatusLookup {
  (doc: CatalogDoc, lang: string): Pick<LanguageVersion, 'status' | 'error' | 'hasPoster'>;
}

export class CatalogQuery {
  constructor(
    private cfg: AppConfig,
    private getCatalog: () => Catalog,
    private index: SearchIndex,
    private status: StatusLookup,
  ) {}

  private isNew(doc: CatalogDoc): boolean {
    if (!doc.modified || !this.cfg.newDays) return false;
    return Date.now() - new Date(doc.modified).getTime() < this.cfg.newDays * 86400_000;
  }

  summary(doc: CatalogDoc, uiLang: string): DocSummary {
    const { version } = pickVersion(doc, uiLang, this.cfg.languages.fallback);
    const languageOrder = [uiLang, 'de', 'en', ...Object.keys(this.cfg.languages.labels)];
    const languages = [...doc.versions.keys()].sort(
      (a, b) => (languageOrder.indexOf(a) + 1 || 99) - (languageOrder.indexOf(b) + 1 || 99) || a.localeCompare(b),
    );
    return {
      id: doc.id,
      title: version.title,
      titles: Object.fromEntries([...doc.versions].map(([l, v]) => [l, v.title])),
      category: doc.category,
      mediaType: doc.mediaType,
      workplaces: doc.workplaces,
      productGroups: doc.productGroups,
      products: doc.products,
      languages,
      version: version.version,
      modified: doc.modified,
      validFrom: doc.validFrom,
      isNew: this.isNew(doc),
    };
  }

  detail(id: string, uiLang: string): DocDetail | undefined {
    const doc = this.getCatalog().docs.get(id);
    if (!doc) return undefined;
    const s = this.summary(doc, uiLang);
    return {
      ...s,
      extra: doc.extra,
      versions: s.languages.map((lang) => {
        const v = doc.versions.get(lang)!;
        return { lang, title: v.title, version: v.version, modified: v.modified, validFrom: v.validFrom, ...this.status(doc, lang) };
      }),
    };
  }

  search(p: SearchParams) {
    const catalog = this.getCatalog();
    const q = p.q?.trim() ?? '';
    const hits = q ? this.index.search(q) : undefined;

    let base = [...catalog.docs.values()];
    if (p.ids) {
      const order = new Map(p.ids.map((id, i) => [id, i]));
      base = base.filter((d) => order.has(d.id)).sort((a, b) => order.get(a.id)! - order.get(b.id)!);
    }
    if (hits) base = base.filter((d) => hits.has(d.id));

    // Facetten: je Facette zählen mit allen ANDEREN Filtern
    const facets: Partial<Record<FacetKey, FacetValue[]>> = {};
    for (const key of this.cfg.facets) {
      const counts = new Map<string, number>();
      for (const d of base) {
        if (!matches(d, p.filters, key)) continue;
        for (const v of facetValues(d, key)) counts.set(v, (counts.get(v) ?? 0) + 1);
      }
      const selected = p.filters[key] ?? [];
      for (const s of selected) if (!counts.has(s)) counts.set(s, 0);
      facets[key] = [...counts]
        .map(([value, count]) => ({ value, count, selected: selected.includes(value) }))
        .sort(this.facetSorter(key));
    }

    let list = base.filter((d) => matches(d, p.filters));
    const sort: SortKey = p.sort ?? (q ? 'relevance' : 'title');
    const title = (d: CatalogDoc) => pickVersion(d, p.uiLang, this.cfg.languages.fallback).version.title;
    if (p.ids && !p.sort) {
      // Reihenfolge der angefragten IDs beibehalten (Favoriten, zuletzt angesehen)
    } else if (sort === 'relevance' && hits) list.sort((a, b) => hits.get(a.id)!.score - hits.get(b.id)!.score);
    else if (sort === 'date') list.sort((a, b) => (b.modified ?? '').localeCompare(a.modified ?? ''));
    else list.sort((a, b) => title(a).localeCompare(title(b), p.uiLang));

    const total = list.length;
    const offset = Math.max(0, p.offset ?? 0);
    const limit = Math.min(200, Math.max(1, p.limit ?? 50));
    const items = list.slice(offset, offset + limit).map((d) => {
      const s = this.summary(d, p.uiLang);
      if (hits && q) {
        // Ausschnitt bevorzugt aus der Fassung in Oberflächensprache, sonst bester Treffer
        const h = hits.get(d.id)!.hits;
        const ordered = [...h.filter((x) => x.lang === p.uiLang), ...h.filter((x) => x.lang !== p.uiLang)];
        for (const x of ordered) {
          const snippet = makeSnippet(this.index.getText(x.key) ?? '', q);
          if (snippet) {
            s.snippet = snippet;
            s.snippetLang = x.lang;
            break;
          }
        }
      }
      return s;
    });
    return { total, items, facets };
  }

  private facetSorter(key: FacetKey) {
    if (key === 'category') {
      const order = this.cfg.categories;
      return (a: FacetValue, b: FacetValue) =>
        (order.indexOf(a.value) + 1 || 999) - (order.indexOf(b.value) + 1 || 999) || a.value.localeCompare(b.value, 'de');
    }
    if (key === 'language') {
      const order = ['de', 'en', ...Object.keys(this.cfg.languages.labels)];
      return (a: FacetValue, b: FacetValue) => (order.indexOf(a.value) + 1 || 99) - (order.indexOf(b.value) + 1 || 99);
    }
    return (a: FacetValue, b: FacetValue) => a.value.localeCompare(b.value, 'de');
  }
}
