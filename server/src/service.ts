import { EventEmitter } from 'node:events';
import type { ReviewReport } from '../../shared/types';
import { buildCatalog, type Catalog } from './catalog/build';
import { SearchIndex } from './catalog/index-db';
import { CatalogQuery } from './catalog/query';
import type { AppConfig } from './config';
import { IngestPipeline } from './ingest/pipeline';
import type { DocumentSource } from './source/types';

/**
 * Hält Katalog, Suchindex und Umwandlung zusammen und baut alles neu auf,
 * sobald die Datenquelle eine Änderung meldet – ohne Neustart.
 */
export class DocumentService extends EventEmitter {
  catalog: Catalog = { docs: new Map(), hidden: [], rowsWithoutFile: [], filesWithoutMetadata: [] };
  catalogVersion = 0;
  readonly index: SearchIndex;
  readonly pipeline: IngestPipeline;
  readonly query: CatalogQuery;
  private rebuilding: Promise<void> | undefined;
  private again = false;
  private progressTimer: NodeJS.Timeout | undefined;
  private unwatch: (() => void) | undefined;

  constructor(
    readonly cfg: AppConfig,
    readonly source: DocumentSource,
  ) {
    super();
    this.index = new SearchIndex(cfg.data.cacheDir);
    this.pipeline = new IngestPipeline(cfg, source, this.index);
    this.query = new CatalogQuery(cfg, () => this.catalog, this.index, (doc, lang) => this.pipeline.status(doc.versions.get(lang)!));
    // Fortschritt der Umwandlung gebündelt melden (Status, neue Volltexte)
    this.pipeline.onProgress = () => {
      if (this.progressTimer) return;
      this.progressTimer = setTimeout(() => {
        this.progressTimer = undefined;
        this.emit('progress', this.pipeline.stats);
      }, 2000);
    };
  }

  async start(): Promise<void> {
    await this.rebuild();
    this.unwatch = this.source.watch(() => void this.rebuild());
  }

  stop(): void {
    this.unwatch?.();
    this.index.close();
  }

  /** Neuaufbau; laufen Änderungen währenddessen ein, wird direkt danach erneut aufgebaut. */
  rebuild(): Promise<void> {
    if (this.rebuilding) {
      this.again = true;
      return this.rebuilding;
    }
    this.rebuilding = (async () => {
      do {
        this.again = false;
        const started = Date.now();
        const snapshot = await this.source.load();
        const catalog = buildCatalog(snapshot, this.cfg);
        this.index.rebuild(catalog);
        this.catalog = catalog;
        this.catalogVersion++;
        await this.pipeline.sync(catalog);
        console.log(
          `[katalog] ${catalog.docs.size} Dokumente, ${catalog.hidden.length} ausgeblendet, ` +
            `${snapshot.filesWithoutMetadata.length} ohne Metadaten – ${Date.now() - started} ms`,
        );
        this.emit('catalog', this.catalogVersion);
      } while (this.again);
    })().finally(() => (this.rebuilding = undefined));
    return this.rebuilding;
  }

  review(uiLang: string): ReviewReport {
    const docs = [...this.catalog.docs.values()];
    const versions = docs.flatMap((d) => [...d.versions.values()].map((v) => ({ d, v, st: this.pipeline.status(v) })));
    return {
      catalogVersion: this.catalogVersion,
      totals: {
        documents: docs.length,
        versions: versions.length,
        hidden: this.catalog.hidden.length,
        videos: docs.filter((d) => d.mediaType === 'video').length,
      },
      missingGermanOrEnglish: docs
        .filter((d) => !d.versions.has('de') || !d.versions.has('en'))
        .map((d) => ({ id: d.id, title: this.query.summary(d, uiLang).title, languages: [...d.versions.keys()] })),
      hiddenItems: this.catalog.hidden,
      rowsWithoutFile: this.catalog.rowsWithoutFile,
      filesWithoutMetadata: this.catalog.filesWithoutMetadata,
      conversionErrors: versions.filter((x) => x.st.status === 'error').map((x) => ({ id: x.d.id, lang: x.v.lang, error: x.st.error ?? '' })),
      conversion: {
        ready: versions.filter((x) => x.st.status === 'ready').length,
        pending: versions.filter((x) => x.st.status === 'pending' || x.st.status === 'converting').length,
        error: versions.filter((x) => x.st.status === 'error').length,
      },
    };
  }
}
