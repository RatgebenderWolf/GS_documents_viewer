import fs from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'csv-parse/sync';
import JSZip from 'jszip';

export type Row = Record<string, string>;

/** Liest einen SharePoint-Export als Tabelle (.csv oder .xlsx). */
export async function readTable(file: string): Promise<Row[]> {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.xlsx') return readXlsx(await fs.readFile(file));
  if (ext === '.csv' || ext === '.txt') return readCsv(await fs.readFile(file, 'utf8'));
  throw new Error(`Metadaten-Format nicht unterstützt: ${ext} (erwartet .csv oder .xlsx)`);
}

export function readCsv(text: string): Row[] {
  text = text.replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = [';', ',', '\t'].reduce((best, d) =>
    firstLine.split(d).length > firstLine.split(best).length ? d : best,
  );
  const records: string[][] = parse(text, {
    delimiter,
    relax_column_count: true,
    relax_quotes: true,
    skip_empty_lines: true,
  });
  return toRows(records);
}

function toRows(records: string[][]): Row[] {
  const [header, ...rest] = records;
  if (!header) return [];
  const keys = header.map((h) => String(h ?? '').trim());
  return rest
    .filter((r) => r.some((c) => String(c ?? '').trim() !== ''))
    .map((r) => Object.fromEntries(keys.map((k, i) => [k, String(r[i] ?? '').trim()])));
}

// ---------- XLSX (bewusst minimal: erstes Tabellenblatt, Kopfzeile in Zeile 1) ----------

const decode = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');

function textOf(xml: string): string {
  return [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => decode(m[1])).join('');
}

function colIndex(ref: string): number {
  const letters = ref.replace(/\d+/g, '');
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** Excel-Seriennummer -> ISO-Datum (für als Datum formatierte Zellen). */
function excelDate(serial: number): string {
  const ms = Math.round((serial - 25569) * 86400 * 1000);
  return new Date(ms).toISOString();
}

export async function readXlsx(buf: Buffer): Promise<Row[]> {
  const zip = await JSZip.loadAsync(buf);
  const shared: string[] = [];
  const sst = await zip.file('xl/sharedStrings.xml')?.async('string');
  if (sst) for (const m of sst.matchAll(/<si>([\s\S]*?)<\/si>/g)) shared.push(textOf(m[1]));

  // Datumsformate erkennen (numFmtId 14–22 oder eigene Formate mit d/m/y)
  const styles = await zip.file('xl/styles.xml')?.async('string');
  const dateStyles = new Set<number>();
  if (styles) {
    const custom = new Map<number, string>();
    for (const m of styles.matchAll(/<numFmt [^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g))
      custom.set(Number(m[1]), m[2]);
    const cellXfs = styles.match(/<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/)?.[1] ?? '';
    [...cellXfs.matchAll(/<xf [^>]*?numFmtId="(\d+)"/g)].forEach((m, i) => {
      const id = Number(m[1]);
      const code = custom.get(id) ?? '';
      if ((id >= 14 && id <= 22) || /[dy]/i.test(code.replace(/\[[^\]]*\]|"[^"]*"/g, ''))) dateStyles.add(i);
    });
  }

  const sheetName = Object.keys(zip.files)
    .filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))[0];
  if (!sheetName) return [];
  const sheet = await zip.file(sheetName)!.async('string');

  const records: string[][] = [];
  for (const rowM of sheet.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    for (const c of rowM[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1];
      const inner = c[2] ?? '';
      const ref = attrs.match(/r="([A-Z]+\d+)"/)?.[1];
      const type = attrs.match(/t="(\w+)"/)?.[1];
      const style = Number(attrs.match(/s="(\d+)"/)?.[1] ?? -1);
      const v = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      let val = '';
      if (type === 's' && v !== undefined) val = shared[Number(v)] ?? '';
      else if (type === 'inlineStr') val = textOf(inner);
      else if (v !== undefined) {
        val = decode(v);
        if (type !== 'str' && type !== 'b' && dateStyles.has(style) && !isNaN(Number(val))) val = excelDate(Number(val));
      }
      row[ref ? colIndex(ref) : row.length] = val;
    }
    records.push(Array.from(row, (x) => x ?? ''));
  }
  return toRows(records);
}
