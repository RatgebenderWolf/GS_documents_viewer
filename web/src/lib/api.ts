import type { DocDetail, PublicConfig, ReviewReport, SearchResponse } from '../../../shared/types';

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`) as Error & { status: number };
    err.status = res.status;
    throw err;
  }
  return res.json() as Promise<T>;
}

export const api = {
  config: () => getJson<PublicConfig>('/api/config'),

  /** `params` sind die URL-Parameter der Suchseite (q, cat, wp, …). */
  search: (params: URLSearchParams, ui: string, signal?: AbortSignal) => {
    const p = new URLSearchParams(params);
    p.set('ui', ui);
    return getJson<SearchResponse>(`/api/search?${p}`, signal);
  },

  doc: (id: string, ui: string, signal?: AbortSignal) =>
    getJson<DocDetail>(`/api/docs/${encodeURIComponent(id)}?ui=${ui}`, signal),

  review: (ui: string) => getJson<ReviewReport>(`/api/review?ui=${ui}`),

  retry: (id: string, lang: string) =>
    fetch(`/api/docs/${encodeURIComponent(id)}/retry?lang=${lang}`, { method: 'POST' }),

  fileUrl: (id: string, lang: string, download = false) =>
    `/api/docs/${encodeURIComponent(id)}/file?lang=${encodeURIComponent(lang)}${download ? '&download=1' : ''}`,

  posterUrl: (id: string, lang: string) => `/api/docs/${encodeURIComponent(id)}/poster?lang=${encodeURIComponent(lang)}`,
};

/** Fester Link (Permalink) zu einem Dokument, optional auf eine Sprachfassung. */
export function permalink(id: string, lang?: string): string {
  return `${location.origin}/d/${encodeURIComponent(id)}${lang ? `?lang=${lang}` : ''}`;
}
