/** Hilfsfunktionen zum Normalisieren von Metadaten und Suchtext. */

const FOLD: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss', æ: 'ae', œ: 'oe' };

/**
 * Faltet Text für Suche: klein, ä->ae, ö->oe, ü->ue, ß->ss, übrige
 * Diakritika entfernt (é->e, č->c, ł->l). So findet "ae" auch "ä".
 */
export function fold(s: string): string {
  return foldWithMap(s).folded;
}

/** Wie fold(), liefert zusätzlich je Zeichen des Ergebnisses die Position im Original. */
export function foldWithMap(s: string): { folded: string; map: number[] } {
  let folded = '';
  const map: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const lower = s[i].toLowerCase();
    let rep = FOLD[lower];
    if (rep === undefined) {
      rep = lower === 'ł' ? 'l' : lower.normalize('NFD').replace(/[̀-ͯ]/g, '');
    }
    for (const ch of rep) {
      folded += ch;
      map.push(i);
    }
  }
  map.push(s.length);
  return { folded, map };
}

/** Teilt Mehrfachwerte ("a;#b", "a; b") anhand eines regulären Ausdrucks. */
export function splitMulti(value: string | undefined, sep: string | undefined): string[] {
  if (!value) return [];
  const parts = sep ? value.split(new RegExp(sep)) : [value];
  // SharePoint-Lookups liefern teils "12;#Wert" – reine Zahlen-IDs verwerfen
  return [...new Set(parts.map((p) => p.trim()).filter((p) => p && !/^\d+$/.test(p)))];
}

/** Datum aus Export lesen: ISO, "TT.MM.JJJJ[ HH:MM]" oder "MM/TT/JJJJ". Ergebnis ISO oder undefined. */
export function parseDate(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const v = value.trim();
  let m = v.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)).toISOString();
  m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i);
  if (m) {
    let h = +(m[4] ?? 0);
    if (m[7]?.toUpperCase() === 'PM' && h < 12) h += 12;
    if (m[7]?.toUpperCase() === 'AM' && h === 12) h = 0;
    return new Date(+m[3], +m[1] - 1, +m[2], h, +(m[5] ?? 0), +(m[6] ?? 0)).toISOString();
  }
  const d = new Date(v);
  return isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** Versionsnummern vergleichen ("2.0" < "10.0"). */
export function compareVersions(a = '', b = ''): number {
  const pa = a.split(/[.,]/).map(Number);
  const pb = b.split(/[.,]/).map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

/** Sprachwert ("Deutsch", "EN", "en-US") auf einen Code abbilden. */
export function normalizeLanguage(value: string | undefined, aliases: Record<string, string[]>): string | undefined {
  if (!value) return undefined;
  const v = value.trim().toLowerCase();
  for (const [code, list] of Object.entries(aliases)) {
    if (code === v || list.some((a) => a.toLowerCase() === v)) return code;
  }
  return /^[a-z]{2}(-[a-z]{2})?$/.test(v) ? v.slice(0, 2) : undefined;
}
