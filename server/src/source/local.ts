import fs from 'node:fs/promises';
import path from 'node:path';
import { watch as chokidarWatch } from 'chokidar';
import type { AppConfig } from '../config';
import { readDocProperties } from './docprops';
import { readTable, type Row } from './table';
import { DOCUMENT_EXTENSIONS, VIDEO_EXTENSIONS, type DocumentSource, type SourceItem, type SourceSnapshot } from './types';

const SUPPORTED = new Set([...DOCUMENT_EXTENSIONS, ...VIDEO_EXTENSIONS]);
const isTempFile = (name: string) => name.startsWith('~$') || name.startsWith('.~lock') || name.startsWith('.');

interface FileInfo {
  rel: string; // relativer Pfad mit "/"
  abs: string;
  name: string;
  size: number;
  mtimeMs: number;
}

async function walk(dir: string, base = dir): Promise<FileInfo[]> {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const out: FileInfo[] = [];
  for (const e of entries) {
    if (isTempFile(e.name)) continue;
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(abs, base)));
    else if (e.isFile() && SUPPORTED.has(path.extname(e.name).toLowerCase())) {
      const st = await fs.stat(abs);
      out.push({ rel: path.relative(base, abs).split(path.sep).join('/'), abs, name: e.name, size: st.size, mtimeMs: st.mtimeMs });
    }
  }
  return out;
}

/** Zeile aus dem Export -> App-Felder gemäß `mapping` (Spaltennamen ohne Beachtung der Groß-/Kleinschreibung). */
export function mapRow(row: Row, mapping: AppConfig['mapping']): Record<string, string> {
  const byLower = new Map(Object.entries(row).map(([k, v]) => [k.trim().toLowerCase(), v]));
  const out: Record<string, string> = {};
  for (const [field, m] of Object.entries(mapping)) {
    if (!m.column) continue;
    const v = byLower.get(m.column.trim().toLowerCase());
    if (v !== undefined && v !== '') out[field] = v;
  }
  return out;
}

function mapDocProps(props: Record<string, string>, mapping: AppConfig['mapping']): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [field, m] of Object.entries(mapping)) {
    if (!m.docProp) continue;
    const v = props[m.docProp.toLowerCase()];
    if (v) out[field] = v;
  }
  return out;
}

/**
 * Prototyp-Datenquelle: Dateien aus einem lokalen Ordner, Metadaten aus
 * einem SharePoint-Export (CSV/XLSX), ergänzt um Word-Dokumenteigenschaften.
 */
export class LocalFolderSource implements DocumentSource {
  readonly name = 'local-folder';
  private files = new Map<string, FileInfo>();
  private propsCache = new Map<string, { key: string; props: Record<string, string> }>();

  constructor(private cfg: AppConfig) {}

  async load(): Promise<SourceSnapshot> {
    const { documentsDir, metadataFile, readDocProperties: useProps } = this.cfg.data;
    const files = await walk(documentsDir);
    this.files = new Map(files.map((f) => [f.rel, f]));

    let rows: Row[] = [];
    try {
      rows = await readTable(metadataFile);
    } catch (err) {
      console.warn(`[quelle] Metadaten-Export nicht lesbar (${metadataFile}): ${(err as Error).message}`);
    }

    // Dateien nach Name (klein) indexieren; gleiche Namen in Unterordnern sind möglich.
    const byName = new Map<string, FileInfo[]>();
    for (const f of files) {
      const k = f.name.toLowerCase();
      byName.set(k, [...(byName.get(k) ?? []), f]);
    }

    const items: SourceItem[] = [];
    const used = new Set<string>();
    const rowsWithoutFile: SourceSnapshot['rowsWithoutFile'] = [];

    for (const row of rows) {
      const fields = mapRow(row, this.cfg.mapping);
      const name = fields.file ?? '';
      const candidates = byName.get(name.toLowerCase()) ?? [];
      // Bei mehrdeutigen Namen: Datei, deren Ordner im "Pfad" des Exports vorkommt.
      const pathHint = (fields.path ?? '').toLowerCase().replace(/\\/g, '/');
      const file =
        candidates.find((c) => !used.has(c.rel) && pathHint && pathHint.includes(path.posix.dirname(c.rel).toLowerCase())) ??
        candidates.find((c) => !used.has(c.rel));
      if (!file) {
        rowsWithoutFile.push({ docId: fields.docId, file: name || '(ohne Namen)' });
        continue;
      }
      used.add(file.rel);
      const props = useProps ? await this.props(file) : {};
      items.push(this.toItem(file, { ...mapDocProps(props, this.cfg.mapping), ...fields }, true));
    }

    // Dateien ohne Zeile im Export: nur aufnehmen, wenn Dokumenteigenschaften eine ID liefern.
    const filesWithoutMetadata: string[] = [];
    for (const f of files) {
      if (used.has(f.rel)) continue;
      const fields = useProps ? mapDocProps(await this.props(f), this.cfg.mapping) : {};
      if (fields.docId) items.push(this.toItem(f, fields, false));
      else filesWithoutMetadata.push(f.rel);
    }

    return { items, rowsWithoutFile, filesWithoutMetadata };
  }

  private toItem(f: FileInfo, fields: Record<string, string>, hasRow: boolean): SourceItem {
    return {
      ref: f.rel,
      fileName: f.name,
      extension: path.extname(f.name).toLowerCase(),
      size: f.size,
      modifiedMs: f.mtimeMs,
      fields,
      hasMetadataRow: hasRow,
    };
  }

  private async props(f: FileInfo): Promise<Record<string, string>> {
    if (!['.docx', '.docm'].includes(path.extname(f.name).toLowerCase())) return {};
    const key = `${f.size}:${f.mtimeMs}`;
    const hit = this.propsCache.get(f.rel);
    if (hit?.key === key) return hit.props;
    const props = await readDocProperties(f.abs);
    this.propsCache.set(f.rel, { key, props });
    return props;
  }

  async localPath(item: SourceItem): Promise<string> {
    const f = this.files.get(item.ref);
    if (!f) throw new Error(`Datei nicht mehr vorhanden: ${item.ref}`);
    return f.abs;
  }

  watch(onChange: () => void): () => void {
    const { documentsDir, metadataFile } = this.cfg.data;
    let timer: NodeJS.Timeout | undefined;
    const trigger = () => {
      clearTimeout(timer);
      timer = setTimeout(onChange, 1500); // Änderungen bündeln (z. B. beim Kopieren vieler Dateien)
    };
    const watcher = chokidarWatch([documentsDir, metadataFile], {
      ignoreInitial: true,
      ignored: (p) => isTempFile(path.basename(p)),
      awaitWriteFinish: { stabilityThreshold: 1000, pollInterval: 200 },
    });
    watcher.on('all', trigger);
    watcher.on('error', (err) => console.warn('[quelle] Dateiüberwachung:', err));
    return () => {
      clearTimeout(timer);
      void watcher.close();
    };
  }
}
