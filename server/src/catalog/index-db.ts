import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import type { Catalog, CatalogDoc } from './build';
import { fold, foldWithMap } from './normalize';

/**
 * Persistenter Suchindex und Text-Cache (SQLite mit FTS5).
 *   texts       – extrahierter Volltext je Datei-Schlüssel (überlebt Neustarts)
 *   conversions – Fehler bei der Umwandlung (damit nicht endlos wiederholt wird)
 *   docs_fts    – Volltextindex je Sprachfassung (wird beim Katalogaufbau neu befüllt)
 * Alle Textspalten im Index sind "gefaltet" (siehe normalize.fold).
 */
export class SearchIndex {
  private db: Database.Database;

  constructor(cacheDir: string) {
    fs.mkdirSync(cacheDir, { recursive: true });
    this.db = new Database(path.join(cacheDir, 'index.sqlite'));
    this.db.pragma('journal_mode = WAL');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS texts (key TEXT PRIMARY KEY, text TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS conversions (key TEXT PRIMARY KEY, error TEXT);
      DROP TABLE IF EXISTS docs_fts;
      CREATE VIRTUAL TABLE docs_fts USING fts5(
        key UNINDEXED, doc_id UNINDEXED, lang UNINDEXED, title, meta, body,
        tokenize = "unicode61 remove_diacritics 2"
      );
    `);
  }

  getText(key: string): string | undefined {
    return (this.db.prepare('SELECT text FROM texts WHERE key = ?').get(key) as { text: string } | undefined)?.text;
  }

  hasText(key: string): boolean {
    return !!this.db.prepare('SELECT 1 FROM texts WHERE key = ?').get(key);
  }

  setText(key: string, text: string): void {
    this.db.prepare('INSERT OR REPLACE INTO texts (key, text) VALUES (?, ?)').run(key, text);
    this.db.prepare('UPDATE docs_fts SET body = ? WHERE key = ?').run(fold(text), key);
  }

  getError(key: string): string | undefined {
    return (this.db.prepare('SELECT error FROM conversions WHERE key = ?').get(key) as { error: string } | undefined)?.error;
  }

  setError(key: string, error: string | null): void {
    if (error === null) this.db.prepare('DELETE FROM conversions WHERE key = ?').run(key);
    else this.db.prepare('INSERT OR REPLACE INTO conversions (key, error) VALUES (?, ?)').run(key, error);
  }

  /** Index komplett aus dem Katalog neu aufbauen (schnell, Texte kommen aus dem Cache). */
  rebuild(catalog: Catalog): void {
    const insert = this.db.prepare('INSERT INTO docs_fts (key, doc_id, lang, title, meta, body) VALUES (?, ?, ?, ?, ?, ?)');
    const tx = this.db.transaction(() => {
      this.db.exec('DELETE FROM docs_fts');
      for (const doc of catalog.docs.values()) {
        const meta = fold(metaText(doc));
        for (const v of doc.versions.values()) {
          insert.run(v.key, doc.id, v.lang, fold(`${v.title} ${doc.id}`), meta, fold(this.getText(v.key) ?? ''));
        }
      }
      // Texte gelöschter Dateien entfernen
      const keys = new Set([...catalog.docs.values()].flatMap((d) => [...d.versions.values()].map((v) => v.key)));
      const del = this.db.prepare('DELETE FROM texts WHERE key = ?');
      for (const { key } of this.db.prepare('SELECT key FROM texts').all() as { key: string }[]) if (!keys.has(key)) del.run(key);
    });
    tx();
  }

  /**
   * Volltextsuche. Liefert je Dokument den besten Treffer (kleiner = besser)
   * und je Sprachfassung, ob der Inhalt getroffen wurde.
   */
  search(query: string): Map<string, { score: number; hits: { lang: string; key: string; score: number }[] }> {
    const terms = queryTerms(query);
    const out = new Map<string, { score: number; hits: { lang: string; key: string; score: number }[] }>();
    if (!terms.length) return out;
    const match = terms.map((t) => `"${t}"*`).join(' AND ');
    const rows = this.db
      .prepare(
        `SELECT key, doc_id, lang, bm25(docs_fts, 0, 0, 0, 10.0, 4.0, 1.0) AS score
         FROM docs_fts WHERE docs_fts MATCH ? ORDER BY score`,
      )
      .all(match) as { key: string; doc_id: string; lang: string; score: number }[];
    for (const r of rows) {
      const e = out.get(r.doc_id) ?? { score: r.score, hits: [] };
      e.score = Math.min(e.score, r.score);
      e.hits.push({ lang: r.lang, key: r.key, score: r.score });
      out.set(r.doc_id, e);
    }
    return out;
  }

  close(): void {
    this.db.close();
  }
}

function metaText(doc: CatalogDoc): string {
  return [doc.id, doc.category, ...doc.workplaces, ...doc.productGroups, ...doc.products, ...Object.values(doc.extra)]
    .filter(Boolean)
    .join(' ');
}

/** Suchbegriffe: gefaltet, nur Buchstaben/Ziffern (FTS-Syntax kann so nicht eingeschleust werden). */
export function queryTerms(query: string): string[] {
  return fold(query)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .slice(0, 12);
}

/**
 * Textausschnitt um den ersten Treffer, Treffer in [[ ]] markiert.
 * Arbeitet auf dem Originaltext, damit Umlaute korrekt angezeigt werden.
 */
export function makeSnippet(text: string, query: string, radius = 90): string | undefined {
  const terms = queryTerms(query);
  if (!terms.length || !text) return undefined;
  const { folded, map } = foldWithMap(text);
  const ranges: [number, number][] = [];
  for (const t of terms) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\p{L}\\p{N}]*`, 'gu');
    for (const m of folded.matchAll(re)) ranges.push([map[m.index!], map[m.index! + m[0].length]]);
  }
  if (!ranges.length) return undefined;
  ranges.sort((a, b) => a[0] - b[0]);
  const first = ranges[0][0];
  let start = Math.max(0, first - radius);
  let end = Math.min(text.length, first + radius * 2);
  // an Wortgrenzen ausrichten
  if (start > 0) start = text.indexOf(' ', start) + 1 || start;
  if (end < text.length) end = text.lastIndexOf(' ', end) > first ? text.lastIndexOf(' ', end) : end;
  let out = '';
  let pos = start;
  for (const [a, b] of ranges) {
    if (a < pos || b > end) continue;
    out += text.slice(pos, a) + '[[' + text.slice(a, b) + ']]';
    pos = b;
  }
  out += text.slice(pos, end);
  out = out.replace(/\s+/g, ' ').trim();
  return (start > 0 ? '… ' : '') + out + (end < text.length ? ' …' : '');
}
