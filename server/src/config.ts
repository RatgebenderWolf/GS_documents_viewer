import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import type { ExternalLink, FacetKey } from '../../shared/types';

export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export interface FieldMapping {
  column?: string;
  docProp?: string;
  multi?: string;
}

export interface AppConfig {
  appName: string;
  server: { host: string; port: number };
  data: { documentsDir: string; metadataFile: string; cacheDir: string; readDocProperties: boolean };
  conversion: { soffice: string; ffmpeg: string; concurrency: number; timeoutSeconds: number };
  mapping: Record<string, FieldMapping>;
  majorVersion: { allowedStatus: string[]; versionPattern: string };
  languages: {
    aliases: Record<string, string[]>;
    labels: Record<string, string>;
    fallback: string[];
    fileNamePattern?: string;
  };
  facets: FacetKey[];
  categories: string[];
  valueLabels: Record<string, Record<string, string>>;
  newDays: number;
  externalLinks: ExternalLink[];
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Tiefes Zusammenführen: Objekte werden gemischt, Listen und Werte ersetzt. */
export function deepMerge<T>(base: T, override: unknown): T {
  if (!isObject(base) || !isObject(override)) return (override ?? base) as T;
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(override)) {
    out[k] = isObject(v) && isObject(out[k]) ? deepMerge(out[k], v) : v;
  }
  return out as T;
}

function readYaml(file: string): unknown {
  return YAML.parse(fs.readFileSync(file, 'utf8')) ?? {};
}

/**
 * Lädt config/app.config.yaml, mischt config/app.config.local.yaml darüber
 * (falls vorhanden) und danach Umgebungsvariablen:
 *   GS_CONFIG        – alternative lokale Konfigurationsdatei
 *   GS_DOCUMENTS_DIR – Dokumentenordner
 *   GS_METADATA_FILE – Metadaten-Export
 *   GS_CACHE_DIR     – Cache-Ordner
 *   PORT / HOST
 */
export function loadConfig(): AppConfig {
  const baseFile = path.join(ROOT_DIR, 'config/app.config.yaml');
  let cfg = readYaml(baseFile) as AppConfig;

  const localFile = process.env.GS_CONFIG
    ? path.resolve(process.env.GS_CONFIG)
    : path.join(ROOT_DIR, 'config/app.config.local.yaml');
  if (fs.existsSync(localFile)) cfg = deepMerge(cfg, readYaml(localFile));

  const env = process.env;
  if (env.GS_DOCUMENTS_DIR) cfg.data.documentsDir = env.GS_DOCUMENTS_DIR;
  if (env.GS_METADATA_FILE) cfg.data.metadataFile = env.GS_METADATA_FILE;
  if (env.GS_CACHE_DIR) cfg.data.cacheDir = env.GS_CACHE_DIR;
  if (env.PORT) cfg.server.port = Number(env.PORT);
  if (env.HOST) cfg.server.host = env.HOST;

  const abs = (p: string) => (path.isAbsolute(p) ? p : path.resolve(ROOT_DIR, p));
  cfg.data.documentsDir = abs(cfg.data.documentsDir);
  cfg.data.metadataFile = abs(cfg.data.metadataFile);
  cfg.data.cacheDir = abs(cfg.data.cacheDir);
  cfg.valueLabels ??= {};
  cfg.externalLinks ??= [];
  cfg.categories ??= [];
  return cfg;
}
