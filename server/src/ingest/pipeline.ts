import { spawn } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { AppConfig } from '../config';
import type { Catalog, CatalogVersion } from '../catalog/build';
import type { SearchIndex } from '../catalog/index-db';
import { extractDocxText } from '../source/docprops';
import type { DocumentSource } from '../source/types';

const WORD_TYPES = new Set(['.docx', '.docm', '.doc', '.odt', '.rtf']);
const BROWSER_VIDEO = new Set(['.mp4', '.m4v', '.webm']);

type Job = { kind: 'convert' | 'text'; v: CatalogVersion };

function run(cmd: string, args: string[], timeoutMs: number): Promise<{ code: number | null; stderr: string; stdout: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    p.stdout.on('data', (d) => (stdout += d));
    p.stderr.on('data', (d) => (stderr += d));
    const t = setTimeout(() => p.kill('SIGKILL'), timeoutMs);
    p.on('error', (e) => {
      clearTimeout(t);
      reject(e);
    });
    p.on('close', (code) => {
      clearTimeout(t);
      resolve({ code, stdout, stderr });
    });
  });
}

/**
 * Erzeugt aus den Quelldateien, was die Oberfläche braucht – ausschließlich lokal:
 *   Word -> PDF (LibreOffice headless), Video -> MP4 (ffmpeg, nur wenn nötig)
 *   + Vorschaubild, Volltext für die Suche.
 * Ergebnisse liegen unter cache/ und sind über den Datei-Schlüssel versioniert:
 * ändert sich die Datei, ändert sich der Schlüssel – veraltete PDFs gibt es nicht.
 */
export class IngestPipeline {
  private queue: Job[] = [];
  private running = new Set<string>();
  /** Belegte Worker-Plätze; jeder Platz hat ein eigenes LibreOffice-Profil. */
  private slots = new Set<number>();
  private pdfDir: string;
  private videoDir: string;
  private posterDir: string;
  private tmpDir: string;
  private waiters = new Map<string, (() => void)[]>();
  private pdftotext: boolean | undefined;
  onProgress: () => void = () => {};

  constructor(
    private cfg: AppConfig,
    private source: DocumentSource,
    private index: SearchIndex,
  ) {
    const c = cfg.data.cacheDir;
    this.pdfDir = path.join(c, 'pdf');
    this.videoDir = path.join(c, 'video');
    this.posterDir = path.join(c, 'poster');
    this.tmpDir = path.join(c, 'tmp');
    for (const d of [this.pdfDir, this.videoDir, this.posterDir, this.tmpDir]) fs.mkdirSync(d, { recursive: true });
  }

  // ---------- Pfade & Zustand ----------

  pdfPath(v: CatalogVersion): string {
    return path.join(this.pdfDir, `${v.key}.pdf`);
  }
  posterPath(v: CatalogVersion): string {
    return path.join(this.posterDir, `${v.key}.jpg`);
  }
  /** Pfad zur auslieferbaren Datei (PDF bzw. browsertaugliches Video) oder undefined. */
  async servablePath(v: CatalogVersion): Promise<string | undefined> {
    if (v.mediaType === 'video') {
      if (BROWSER_VIDEO.has(v.item.extension)) return this.source.localPath(v.item);
      const p = path.join(this.videoDir, `${v.key}.mp4`);
      return fs.existsSync(p) ? p : undefined;
    }
    if (v.item.extension === '.pdf') return this.source.localPath(v.item);
    const p = this.pdfPath(v);
    return fs.existsSync(p) ? p : undefined;
  }

  status(v: CatalogVersion): { status: 'ready' | 'pending' | 'converting' | 'error'; error?: string; hasPoster?: boolean } {
    const hasPoster = v.mediaType === 'video' ? fs.existsSync(this.posterPath(v)) : undefined;
    const needsConversion = v.mediaType === 'video' ? !BROWSER_VIDEO.has(v.item.extension) : v.item.extension !== '.pdf';
    if (!needsConversion) return { status: 'ready', hasPoster };
    const file = v.mediaType === 'video' ? path.join(this.videoDir, `${v.key}.mp4`) : this.pdfPath(v);
    if (fs.existsSync(file)) return { status: 'ready', hasPoster };
    if (this.running.has(v.key)) return { status: 'converting', hasPoster };
    const error = this.index.getError(v.key);
    if (error) return { status: 'error', error, hasPoster };
    return { status: 'pending', hasPoster };
  }

  // ---------- Warteschlange ----------

  /** Nach jedem Katalogaufbau: fehlende Ergebnisse einplanen, Verwaistes löschen. */
  async sync(catalog: Catalog): Promise<void> {
    const versions = [...catalog.docs.values()].flatMap((d) => [...d.versions.values()]);
    const keys = new Set(versions.map((v) => v.key));
    this.queue = this.queue.filter((j) => keys.has(j.v.key));
    for (const v of versions) {
      if (!this.index.hasText(v.key) && v.mediaType === 'document' && WORD_TYPES.has(v.item.extension) && v.item.extension !== '.doc')
        this.enqueue({ kind: 'text', v });
      const st = this.status(v);
      const needsPoster = v.mediaType === 'video' && !st.hasPoster;
      if ((st.status === 'pending' || needsPoster) && !this.index.getError(v.key)) this.enqueue({ kind: 'convert', v });
    }
    // Leerer Katalog = vermutlich Export kurzzeitig nicht lesbar: Cache dann nicht leeren
    if (keys.size) await this.removeOrphans(keys);
    this.pump();
  }

  /** Umwandlung vorziehen (jemand öffnet das Dokument gerade) und auf das Ergebnis warten. */
  async request(v: CatalogVersion, waitMs = 0): Promise<void> {
    const st = this.status(v);
    if (st.status === 'ready' || st.status === 'error') return;
    const i = this.queue.findIndex((j) => j.kind === 'convert' && j.v.key === v.key);
    const job = i >= 0 ? this.queue.splice(i, 1)[0] : { kind: 'convert' as const, v };
    if (!this.running.has(v.key)) this.queue.unshift(job);
    this.pump();
    if (waitMs > 0) {
      await new Promise<void>((resolve) => {
        const t = setTimeout(resolve, waitMs);
        this.waiters.set(v.key, [...(this.waiters.get(v.key) ?? []), () => (clearTimeout(t), resolve())]);
      });
    }
  }

  /** Bearbeitete Fehler zurücksetzen und erneut versuchen. */
  retry(v: CatalogVersion): void {
    this.index.setError(v.key, null);
    void this.request(v);
  }

  get stats() {
    return { queued: this.queue.length, running: this.running.size };
  }

  private enqueue(job: Job): void {
    if (this.queue.some((j) => j.kind === job.kind && j.v.key === job.v.key)) return;
    // Text zuerst (schnell, macht die Suche sofort vollständig), dann Umwandlungen
    if (job.kind === 'text') {
      const firstConvert = this.queue.findIndex((j) => j.kind === 'convert');
      this.queue.splice(firstConvert < 0 ? this.queue.length : firstConvert, 0, job);
    } else this.queue.push(job);
  }

  private pump(): void {
    const max = Math.max(1, this.cfg.conversion.concurrency);
    while (this.slots.size < max && this.queue.length) {
      const idx = this.queue.findIndex((j) => !this.running.has(j.v.key));
      if (idx < 0) return;
      const [job] = this.queue.splice(idx, 1);
      let worker = 0;
      while (this.slots.has(worker)) worker++;
      this.slots.add(worker);
      this.running.add(job.v.key);
      this.process(job, worker)
        .catch((err) => console.warn(`[umwandlung] ${job.v.item.ref}: ${(err as Error).message}`))
        .finally(() => {
          this.running.delete(job.v.key);
          this.slots.delete(worker);
          for (const w of this.waiters.get(job.v.key) ?? []) w();
          this.waiters.delete(job.v.key);
          this.onProgress();
          this.pump();
        });
    }
  }

  private async process(job: Job, worker: number): Promise<void> {
    const { v } = job;
    const src = await this.source.localPath(v.item);
    if (job.kind === 'text') {
      if (!this.index.hasText(v.key) && ['.docx', '.docm'].includes(v.item.extension)) this.index.setText(v.key, await extractDocxText(src));
      return;
    }
    if (v.mediaType === 'video') return this.processVideo(v, src);
    if (WORD_TYPES.has(v.item.extension)) await this.convertWord(v, src, worker);
    // Volltext aus dem PDF, wenn er nicht direkt aus der Word-Datei kommt
    if (!this.index.hasText(v.key)) {
      const pdf = await this.servablePath(v);
      if (pdf) {
        const text = await this.pdfText(pdf);
        if (text !== undefined) this.index.setText(v.key, text);
      }
    }
  }

  private async convertWord(v: CatalogVersion, src: string, worker: number): Promise<void> {
    if (fs.existsSync(this.pdfPath(v))) return;
    const out = path.join(this.tmpDir, `w${worker}-${v.key}`);
    await fsp.mkdir(out, { recursive: true });
    // Eigenes LibreOffice-Profil je Worker, sonst blockieren sich parallele Aufrufe
    const profile = pathToFileURL(path.join(this.cfg.data.cacheDir, `lo-profile-${worker}`)).href;
    const started = Date.now();
    try {
      const r = await run(
        this.cfg.conversion.soffice,
        [`-env:UserInstallation=${profile}`, '--headless', '--norestore', '--nologo', '--convert-to', 'pdf', '--outdir', out, src],
        this.cfg.conversion.timeoutSeconds * 1000,
      );
      const produced = (await fsp.readdir(out)).find((f) => f.toLowerCase().endsWith('.pdf'));
      if (!produced) throw new Error(`LibreOffice lieferte kein PDF (Code ${r.code}) ${r.stderr.trim().slice(0, 300)}`);
      await fsp.rename(path.join(out, produced), this.pdfPath(v));
      this.index.setError(v.key, null);
      console.log(`[umwandlung] PDF erstellt: ${v.item.ref} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
    } catch (err) {
      const msg = (err as NodeJS.ErrnoException).code === 'ENOENT'
        ? `LibreOffice nicht gefunden ("${this.cfg.conversion.soffice}"). Bitte installieren oder conversion.soffice setzen.`
        : (err as Error).message;
      this.index.setError(v.key, msg);
      throw new Error(msg);
    } finally {
      await fsp.rm(out, { recursive: true, force: true });
    }
  }

  private async processVideo(v: CatalogVersion, src: string): Promise<void> {
    const ffmpeg = this.cfg.conversion.ffmpeg;
    const timeout = this.cfg.conversion.timeoutSeconds * 1000 * 10;
    try {
      if (!BROWSER_VIDEO.has(v.item.extension)) {
        const target = path.join(this.videoDir, `${v.key}.mp4`);
        const tmp = path.join(this.tmpDir, `${v.key}.mp4`);
        const r = await run(ffmpeg, ['-y', '-i', src, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p',
          '-c:a', 'aac', '-movflags', '+faststart', tmp], timeout);
        if (r.code !== 0) throw new Error(`ffmpeg-Fehler: ${r.stderr.trim().split('\n').at(-1)}`);
        await fsp.rename(tmp, target);
      }
      if (!fs.existsSync(this.posterPath(v))) {
        await run(ffmpeg, ['-y', '-ss', '1', '-i', src, '-frames:v', '1', '-vf', 'scale=640:-2', '-q:v', '4', this.posterPath(v)], 60_000);
      }
      this.index.setError(v.key, null);
    } catch (err) {
      const msg = (err as NodeJS.ErrnoException).code === 'ENOENT' ? `ffmpeg nicht gefunden ("${ffmpeg}").` : (err as Error).message;
      // Fehlendes Vorschaubild ist kein Fehler, solange das Video abspielbar ist
      if (!BROWSER_VIDEO.has(v.item.extension)) {
        this.index.setError(v.key, msg);
        throw new Error(msg);
      }
    }
  }

  private async pdfText(pdf: string): Promise<string | undefined> {
    if (this.pdftotext === false) return undefined;
    try {
      const r = await run('pdftotext', ['-enc', 'UTF-8', pdf, '-'], 60_000);
      this.pdftotext = true;
      return r.code === 0 ? r.stdout : undefined;
    } catch {
      this.pdftotext = false; // poppler nicht installiert: Volltext nur für .docx
      return undefined;
    }
  }

  private async removeOrphans(keys: Set<string>): Promise<void> {
    for (const dir of [this.pdfDir, this.videoDir, this.posterDir]) {
      for (const f of await fsp.readdir(dir)) {
        const key = f.replace(/\.[^.]+$/, '');
        if (!keys.has(key)) await fsp.rm(path.join(dir, f), { force: true });
      }
    }
  }
}
