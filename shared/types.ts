// Typen, die Server und Oberfläche gemeinsam nutzen (API-Vertrag).

export type MediaType = 'document' | 'video';

/** Facetten-Schlüssel = Felder, nach denen gefiltert werden kann. */
export type FacetKey = 'category' | 'mediaType' | 'workplaces' | 'productGroups' | 'products' | 'language';

/** URL-Parameter je Facette (kurz, damit Links und QR-Codes kompakt bleiben). */
export const FACET_PARAMS: Record<FacetKey, string> = {
  category: 'cat',
  mediaType: 'type',
  workplaces: 'wp',
  productGroups: 'pg',
  products: 'prod',
  language: 'lang',
};

export type SortKey = 'relevance' | 'title' | 'date';

/** Eine Sprachfassung eines Dokuments. */
export interface LanguageVersion {
  lang: string;
  title: string;
  version?: string;
  modified?: string; // ISO-Datum
  validFrom?: string; // ISO-Datum
  /** Zustand des PDFs bzw. Videos. */
  status: 'ready' | 'pending' | 'converting' | 'error';
  error?: string;
  hasPoster?: boolean;
}

/** Ein Dokument (fachliche Einheit) in Listen. */
export interface DocSummary {
  id: string;
  title: string; // in der angefragten Oberflächensprache (mit Fallback)
  titles: Record<string, string>;
  category?: string;
  mediaType: MediaType;
  workplaces: string[];
  productGroups: string[];
  products: string[];
  languages: string[];
  version?: string;
  modified?: string;
  validFrom?: string;
  isNew: boolean;
  /** Textausschnitt mit Treffern; Treffer sind in [[ ]] eingeschlossen. */
  snippet?: string;
  snippetLang?: string;
}

export interface DocDetail extends DocSummary {
  versions: LanguageVersion[];
  /** Zusätzliche Metadaten (erweiterbare Felder). */
  extra: Record<string, string>;
}

export interface FacetValue {
  value: string;
  count: number;
  selected: boolean;
}

export interface SearchResponse {
  total: number;
  items: DocSummary[];
  facets: Partial<Record<FacetKey, FacetValue[]>>;
  catalogVersion: number;
}

export interface ExternalLink {
  label: Record<string, string>;
  url: string;
  icon?: string;
}

export interface PublicConfig {
  appName: string;
  facets: FacetKey[];
  languageLabels: Record<string, string>;
  fallback: string[];
  valueLabels: Record<string, Record<string, string>>;
  externalLinks: ExternalLink[];
  newDays: number;
}

export interface ReviewReport {
  catalogVersion: number;
  totals: { documents: number; versions: number; hidden: number; videos: number };
  missingGermanOrEnglish: { id: string; title: string; languages: string[] }[];
  hiddenItems: { file: string; docId?: string; reason: string }[];
  rowsWithoutFile: { docId?: string; file: string }[];
  filesWithoutMetadata: string[];
  conversionErrors: { id: string; lang: string; error: string }[];
  conversion: { ready: number; pending: number; error: number };
}
