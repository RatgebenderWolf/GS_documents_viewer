/**
 * Erzeugt Beispieldaten unter data/sample/:
 *   documents/*.docx   – Word-Dateien (Überschriften, Schritte, Tabellen, Kopf-/Fußzeile)
 *   documents/videos/  – kurze Testvideos (ffmpeg, falls installiert)
 *   metadata.csv       – Metadaten im Stil eines SharePoint-Exports
 *
 * Abgedeckte Fälle: mehrere Arbeitsplätze/Produkte, DE/EN + FR/CS/PL,
 * fehlende Sprachfassungen (Fallback), Entwürfe/Nebenversionen (unsichtbar),
 * ältere Hauptversion neben neuerer, Datei nur mit Dokumenteigenschaften,
 * Datei ohne Metadaten, Exportzeile ohne Datei, unterschiedliche Datumsangaben.
 *
 * Aufruf: npm run sample
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel, LevelFormat, Packer, PageNumber,
  Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType,
} from 'docx';
import { CATEGORY_STEPS, TECH_DATA, TEXT, type Lang } from './sample-content';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'data/sample');
const DOCS = path.join(OUT, 'documents');

// ---------- Stammdaten (öffentlich bekannte Produktnamen, Beispiele) ----------

const GROUP_OF: Record<string, string> = {
  'Framax Xlife': 'Wandschalung',
  'Frami Xlife': 'Wandschalung',
  Dokaflex: 'Deckenschalung',
  'Dokadek 30': 'Deckenschalung',
  'Staxo 100': 'Traggerüste',
  'Xclimb 60': 'Kletterschalung',
  'Doka-Träger H20': 'Schalungsträger',
};

const PREFIX: Record<string, string> = {
  Qualitätsstandard: 'QS', Sanierungsanleitung: 'SA', Verpackungsanleitung: 'VA', Inspektionsanleitung: 'IA',
  'Qualitätscheck Yard': 'QY', Videos: 'VID', Auslieferung: 'AL', Verpackungsmaterial: 'VM',
  Sicherheitsunterweisung: 'SU', Niederlassung: 'NL', Ausstattung: 'AS', Betriebsanleitung: 'BA',
  Montageanleitung: 'MA', Umbauanleitung: 'UA', Produktdatenblatt: 'PD', Schaltplan: 'SP', 'Allgemeine Infos': 'AI',
};

interface Spec {
  cat: string;
  de: string;
  en: string;
  wp: string[];
  prod: string[];
  langs: Lang[];
  version?: string;
  status?: string;
  daysAgo: number;
  /** Zusätzliche Datei: Entwurf einer neueren Version (darf nicht erscheinen). */
  draftNext?: string;
  /** Zusätzlich ältere Hauptversion im Export (darf nicht erscheinen). */
  olderMajor?: string;
  /** Nur Dokumenteigenschaften, keine Zeile im Export. */
  propsOnly?: boolean;
}

const S = (cat: string, de: string, en: string, wp: string[], prod: string[], langs: Lang[], daysAgo: number, extra: Partial<Spec> = {}): Spec =>
  ({ cat, de, en, wp, prod, langs, daysAgo, ...extra });

const ALL: Lang[] = ['de', 'en', 'fr', 'cs', 'pl'];
const DE_EN: Lang[] = ['de', 'en'];

const SPECS: Spec[] = [
  S('Sanierungsanleitung', 'Sanierung Framax Xlife Rahmen', 'Repair of Framax Xlife frames', ['Sanierung Rahmenschalung', 'Schweißplatz'], ['Framax Xlife'], ALL, 12, { version: '3.0', draftNext: '3.1' }),
  S('Sanierungsanleitung', 'Sanierung Frami Xlife Rahmen', 'Repair of Frami Xlife frames', ['Sanierung Rahmenschalung'], ['Frami Xlife'], ['de', 'en', 'cs'], 95),
  S('Sanierungsanleitung', 'Plattentausch Framax Xlife', 'Sheet replacement Framax Xlife', ['Plattentausch', 'Sanierung Rahmenschalung'], ['Framax Xlife', 'Frami Xlife'], ['de', 'en', 'pl'], 40, { version: '2.0', olderMajor: '1.0' }),
  S('Sanierungsanleitung', 'Sanierung Dokadek 30 Paneele', 'Repair of Dokadek 30 panels', ['Sanierung Rahmenschalung', 'Lackierung'], ['Dokadek 30'], DE_EN, 200),
  S('Qualitätsstandard', 'Reinigungsstandard Rahmenschalung', 'Cleaning standard framed formwork', ['Reinigung'], ['Framax Xlife', 'Frami Xlife'], ALL, 5),
  S('Qualitätsstandard', 'Qualitätsstandard Doka-Träger H20', 'Quality standard Doka beam H20', ['Wareneingang', 'Reinigung'], ['Doka-Träger H20'], ['de', 'en', 'fr'], 150),
  S('Qualitätsstandard', 'Lackierqualität Stahlteile', 'Paint quality steel parts', ['Lackierung'], ['Staxo 100', 'Xclimb 60'], DE_EN, 330),
  S('Verpackungsanleitung', 'Verpackung Framax Xlife Elemente', 'Packaging of Framax Xlife panels', ['Kommissionierung und Versand'], ['Framax Xlife'], ['de', 'en', 'pl'], 22),
  S('Verpackungsanleitung', 'Verpackung Doka-Träger H20 im Bündel', 'Packaging Doka beam H20 in bundles', ['Kommissionierung und Versand'], ['Doka-Träger H20'], DE_EN, 61),
  S('Verpackungsanleitung', 'Verpackung Staxo 100 Rahmen', 'Packaging Staxo 100 frames', ['Kommissionierung und Versand'], ['Staxo 100'], ['de'], 120),
  S('Inspektionsanleitung', 'Eingangsinspektion Rücklieferungen', 'Incoming inspection of returns', ['Wareneingang'], [], ALL, 3),
  S('Inspektionsanleitung', 'Inspektion Dokaflex Deckenstützen', 'Inspection of Dokaflex floor props', ['Wareneingang'], ['Dokaflex'], ['de', 'en', 'cs'], 75),
  S('Inspektionsanleitung', 'Inspektion Xclimb 60 Kletterkonsolen', 'Inspection of Xclimb 60 climbing brackets', ['Wareneingang', 'Schweißplatz'], ['Xclimb 60'], DE_EN, 410),
  S('Qualitätscheck Yard', 'Wöchentlicher Yard-Check', 'Weekly yard check', ['Kommissionierung und Versand', 'Wareneingang'], [], DE_EN, 9),
  S('Qualitätscheck Yard', 'Lagerung Schalungsträger im Freien', 'Outdoor storage of formwork beams', ['Kommissionierung und Versand'], ['Doka-Träger H20'], ['de', 'fr'], 180),
  S('Sicherheitsunterweisung', 'Sicherheitsunterweisung Hochdruckreiniger', 'Safety briefing high-pressure cleaner', ['Reinigung'], [], ALL, 14),
  S('Sicherheitsunterweisung', 'Sicherheitsunterweisung Schweißarbeiten', 'Safety briefing welding work', ['Schweißplatz'], [], ['de', 'en', 'pl'], 260),
  S('Sicherheitsunterweisung', 'Unterweisung Flurförderzeuge', 'Briefing industrial trucks', ['Wareneingang', 'Kommissionierung und Versand'], [], DE_EN, 45),
  S('Betriebsanleitung', 'Betriebsanleitung Reinigungsanlage Rahmen', 'Operating instructions frame cleaning system', ['Reinigung'], ['Framax Xlife', 'Frami Xlife'], ['de', 'en', 'cs'], 70),
  S('Betriebsanleitung', 'Betriebsanleitung Lackierkabine', 'Operating instructions paint booth', ['Lackierung'], [], DE_EN, 365),
  S('Montageanleitung', 'Montage Staxo 100 Traggerüst Probeaufbau', 'Assembly Staxo 100 shoring trial set-up', ['Kommissionierung und Versand'], ['Staxo 100'], ['de', 'en', 'fr'], 33),
  S('Montageanleitung', 'Montage Xclimb 60 Konsole', 'Assembly Xclimb 60 bracket', ['Schweißplatz'], ['Xclimb 60'], DE_EN, 140),
  S('Umbauanleitung', 'Umbau Framax Xlife Universalelement', 'Conversion Framax Xlife universal panel', ['Sanierung Rahmenschalung'], ['Framax Xlife'], DE_EN, 88),
  S('Umbauanleitung', 'Umbau Dokadek 30 Randfeld', 'Conversion Dokadek 30 edge panel', ['Sanierung Rahmenschalung'], ['Dokadek 30'], ['de'], 18),
  S('Produktdatenblatt', 'Produktdatenblatt Framax Xlife', 'Product data sheet Framax Xlife', [], ['Framax Xlife'], ALL, 250),
  S('Produktdatenblatt', 'Produktdatenblatt Dokadek 30', 'Product data sheet Dokadek 30', [], ['Dokadek 30'], DE_EN, 60),
  S('Produktdatenblatt', 'Produktdatenblatt Doka-Träger H20', 'Product data sheet Doka beam H20', [], ['Doka-Träger H20'], ['de', 'en', 'cs', 'pl'], 500),
  S('Auslieferung', 'Ladungssicherung Lkw', 'Load securing on trucks', ['Kommissionierung und Versand'], [], ALL, 26),
  S('Auslieferung', 'Auslieferung Großprojekte', 'Delivery for major projects', ['Kommissionierung und Versand'], ['Staxo 100', 'Dokaflex'], DE_EN, 7),
  S('Verpackungsmaterial', 'Übersicht Verpackungsmaterial', 'Overview of packaging material', ['Kommissionierung und Versand'], [], DE_EN, 55),
  S('Niederlassung', 'Hallenplan und Zonen', 'Hall layout and zones', [], [], DE_EN, 100),
  S('Ausstattung', 'Ausstattung Arbeitsplatz Sanierung', 'Equipment repair workstation', ['Sanierung Rahmenschalung'], [], DE_EN, 140),
  S('Schaltplan', 'Schaltplan Reinigungsanlage', 'Circuit diagram cleaning system', ['Reinigung'], [], DE_EN, 600),
  S('Allgemeine Infos', 'Kontakte und Ansprechpartner', 'Contacts', [], [], DE_EN, 2),
  // Sonderfälle
  S('Sanierungsanleitung', 'Sanierung Dokaflex Stützen', 'Repair of Dokaflex props', ['Sanierung Rahmenschalung'], ['Dokaflex'], ['de', 'fr'], 30), // EN fehlt -> Fallback
  S('Betriebsanleitung', 'Operating instructions edge sealing unit', 'Operating instructions edge sealing unit', ['Sanierung Rahmenschalung'], [], ['en'], 50), // nur EN
  S('Montageanleitung', 'Montage Frami Xlife Eckverbindung', 'Assembly Frami Xlife corner connection', ['Kommissionierung und Versand'], ['Frami Xlife'], DE_EN, 1, { version: '0.3', status: 'Entwurf' }), // reiner Entwurf -> unsichtbar
  S('Allgemeine Infos', 'Glossar Schalungstechnik', 'Glossary formwork technology', [], [], DE_EN, 80, { propsOnly: true }), // nur Dokumenteigenschaften
];

const VIDEOS = [
  { de: 'Video: Reinigung Framax Xlife', en: 'Video: Cleaning Framax Xlife', wp: ['Reinigung'], prod: ['Framax Xlife'], langs: DE_EN, daysAgo: 4 },
  { de: 'Video: Plattentausch Schritt für Schritt', en: 'Video: Sheet replacement step by step', wp: ['Plattentausch'], prod: ['Framax Xlife', 'Frami Xlife'], langs: ['de'] as Lang[], daysAgo: 90 },
  { de: 'Video: Ladungssicherung', en: 'Video: Load securing', wp: ['Kommissionierung und Versand'], prod: [], langs: ['en'] as Lang[], daysAgo: 20 },
];

// ---------- Hilfen ----------

const pad = (n: number) => String(n).padStart(2, '0');
const deDate = (d: Date) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
const deDay = (d: Date) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(8 + (n % 9), (n * 7) % 60, 0, 0);
  return d;
};
const slug = (s: string) =>
  s.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss')
    .replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
const titleFor = (spec: { de: string; en: string }, lang: Lang) => (lang === 'de' ? spec.de : spec.en);

const LIGHT = 'E7E6E1';
const cell = (text: string, header = false) =>
  new TableCell({
    children: [new Paragraph({ children: [new TextRun({ text, bold: header, size: 20 })] })],
    shading: header ? { type: ShadingType.CLEAR, color: 'auto', fill: LIGHT } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
  });
const table = (head: string[], rows: string[][]) =>
  new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [new TableRow({ tableHeader: true, children: head.map((h) => cell(h, true)) }), ...rows.map((r) => new TableRow({ children: r.map((c) => cell(c)) }))],
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: '999999' },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: '999999' },
      left: { style: BorderStyle.SINGLE, size: 4, color: '999999' },
      right: { style: BorderStyle.SINGLE, size: 4, color: '999999' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: 'BBBBBB' },
      insideVertical: { style: BorderStyle.SINGLE, size: 2, color: 'BBBBBB' },
    },
  });
const h1 = (t: string) => new Paragraph({ text: t, heading: HeadingLevel.HEADING_1, spacing: { after: 160 } });
const h2 = (t: string) => new Paragraph({ text: t, heading: HeadingLevel.HEADING_2, spacing: { before: 280, after: 120 } });
const p = (t: string) => new Paragraph({ children: [new TextRun(t)], spacing: { after: 120 } });

interface DocInput {
  docId: string;
  cat: string;
  title: string;
  lang: Lang;
  products: string[];
  workplaces: string[];
  version: string;
  status: string;
  valid: Date;
}

async function writeDocx(file: string, d: DocInput) {
  const t = TEXT[d.lang];
  const steps = d.lang === 'de' || d.lang === 'en' ? CATEGORY_STEPS[d.cat]?.[d.lang] ?? t.genericSteps : t.genericSteps;
  const product = d.products[0] ?? 'Framax Xlife';
  const children: (Paragraph | Table)[] = [
    h1(d.title),
    p(`${t.docNo} ${d.docId} · ${t.version} ${d.version} · ${t.validFrom} ${deDay(d.valid)}`),
    h2(`1  ${t.purpose}`),
    p(t.intro(d.title, d.products, d.workplaces)),
    h2(`2  ${t.safety}`),
    ...t.safetyItems.map((s) => new Paragraph({ text: s, bullet: { level: 0 } })),
  ];
  if (d.cat === 'Produktdatenblatt') {
    children.push(h2(`3  ${t.techData}`), table(t.techCols, TECH_DATA[product] ?? TECH_DATA['Framax Xlife']));
  } else {
    children.push(
      h2(`3  ${t.tools}`),
      table(t.toolCols, t.toolRows),
      h2(`4  ${t.steps}`),
      ...steps.map((s) => new Paragraph({ text: s, numbering: { reference: 'steps', level: 0 }, spacing: { after: 80 } })),
      h2(`5  ${t.checks}`),
      table(t.checkCols, t.checkRows(product)),
    );
  }
  children.push(h2(t.refs), ...t.refItems.map((s) => new Paragraph({ text: s, bullet: { level: 0 } })), p(''), p(t.sampleNote));

  const doc = new Document({
    title: d.title,
    creator: 'Beispieldaten-Generator',
    description: t.sampleNote,
    customProperties: [
      { name: 'Dokumentnummer', value: d.docId },
      { name: 'Dokumentart', value: d.cat },
      { name: 'Sprache', value: d.lang },
      { name: 'Version', value: d.version },
      { name: 'Status', value: d.status },
      { name: 'Arbeitsplatz', value: d.workplaces.join(';') },
      { name: 'Produkt', value: d.products.join(';') },
      { name: 'Produktgruppe', value: [...new Set(d.products.map((x) => GROUP_OF[x]))].join(';') },
    ].filter((x) => x.value),
    styles: { default: { document: { run: { font: 'Arial', size: 21 } } } },
    numbering: {
      config: [{
        reference: 'steps',
        levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 440, hanging: 300 } } } }],
      }],
    },
    sections: [{
      headers: {
        default: new Header({ children: [new Paragraph({ children: [new TextRun({ text: `${d.docId}  |  ${d.cat}`, size: 16, color: '666666' })], alignment: AlignmentType.RIGHT })] }),
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ size: 16, color: '666666', children: [`${t.version} ${d.version}  ·  ${t.page} `, PageNumber.CURRENT, ' / ', PageNumber.TOTAL_PAGES] })],
          })],
        }),
      },
      children,
    }],
  });
  fs.writeFileSync(file, await Packer.toBuffer(doc));
}

// ---------- CSV im Stil eines SharePoint-Exports ----------

const COLUMNS = ['ID', 'Name', 'Titel', 'Dokumentnummer', 'Dokumentart', 'Medientyp', 'Arbeitsplatz', 'Produktgruppe', 'Produkt',
  'Sprache', 'Version', 'Status', 'Gültig ab', 'Geändert', 'Geändert von', 'Pfad'];
const rows: string[][] = [];
let spId = 100;
const csvCell = (v: string) => (/[",;\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
function addRow(r: Record<string, string>) {
  rows.push(COLUMNS.map((c) => r[c] ?? ''));
}

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(DOCS, 'videos'), { recursive: true });
  const counters: Record<string, number> = {};
  let files = 0;

  for (const spec of SPECS) {
    const prefix = PREFIX[spec.cat];
    counters[prefix] = (counters[prefix] ?? 1000) + 10;
    const docId = `${prefix}-${counters[prefix]}`;
    const version = spec.version ?? '1.0';
    const status = spec.status ?? 'Veröffentlicht';
    const groups = [...new Set(spec.prod.map((x) => GROUP_OF[x]))];

    for (const lang of spec.langs) {
      const title = titleFor(spec, lang);
      const base = `${docId}_${slug(title)}_${lang.toUpperCase()}`;
      const write = async (fileName: string, v: string, st: string, ago: number, withRow = true) => {
        const modified = daysAgo(ago);
        await writeDocx(path.join(DOCS, fileName), { docId, cat: spec.cat, title, lang, products: spec.prod, workplaces: spec.wp, version: v, status: st, valid: modified });
        files++;
        if (withRow)
          addRow({
            ID: String(spId++), Name: fileName, Titel: title, Dokumentnummer: docId, Dokumentart: spec.cat, Medientyp: 'Dokument',
            Arbeitsplatz: spec.wp.join(';#'), Produktgruppe: groups.join(';#'), Produkt: spec.prod.join(';#'),
            Sprache: lang === 'de' ? 'Deutsch' : lang === 'en' ? 'Englisch' : lang.toUpperCase(),
            Version: v, Status: st, 'Gültig ab': deDay(modified), Geändert: deDate(modified), 'Geändert von': 'Mustermann, Max',
            Pfad: 'sites/gs-handbuch/Freigegebene Dokumente',
          });
      };
      await write(`${base}.docx`, version, status, spec.daysAgo + (lang === 'de' ? 0 : 1), !spec.propsOnly);
      if (spec.draftNext && lang === 'de') await write(`${base}_Entwurf.docx`, spec.draftNext, 'Entwurf', 0);
      if (spec.olderMajor && lang === 'de') await write(`${base}_v${spec.olderMajor.replace('.', '-')}.docx`, spec.olderMajor, 'Veröffentlicht', spec.daysAgo + 400);
    }
  }

  // Datei ohne Metadaten (erscheint nur in der Prüfansicht)
  const orphan = new Document({ sections: [{ children: [h1('Altes Formular'), p('Diese Datei hat weder eine Zeile im Export noch Dokumenteigenschaften.')] }] });
  fs.writeFileSync(path.join(DOCS, 'Altes_Formular_ohne_Metadaten.docx'), await Packer.toBuffer(orphan));
  // Exportzeile ohne Datei (erscheint nur in der Prüfansicht)
  addRow({ ID: String(spId++), Name: 'AI-9990_Geloeschtes_Dokument_DE.docx', Titel: 'Gelöschtes Dokument', Dokumentnummer: 'AI-9990', Dokumentart: 'Allgemeine Infos', Sprache: 'Deutsch', Version: '1.0', Status: 'Veröffentlicht', Geändert: deDate(daysAgo(300)) });

  // Videos
  const ffmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
  let vid = 0;
  for (const v of VIDEOS) {
    vid++;
    const docId = `VID-${1000 + vid * 10}`;
    for (const lang of v.langs) {
      const title = titleFor(v, lang);
      const fileName = `videos/${docId}_${slug(title)}_${lang.toUpperCase()}.mp4`;
      if (ffmpeg) {
        const hue = (vid * 97) % 360;
        const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error',
          '-f', 'lavfi', '-i', `testsrc2=size=640x360:rate=25:duration=6,hue=h=${hue}`,
          '-f', 'lavfi', '-i', `sine=frequency=${300 + vid * 110}:duration=6`,
          '-shortest', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '30', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '48k',
          '-movflags', '+faststart', path.join(DOCS, fileName)]);
        if (r.status !== 0) console.warn('ffmpeg:', r.stderr.toString());
      } else console.warn('ffmpeg nicht gefunden – Video-Zeilen werden ohne Datei erzeugt.');
      const modified = daysAgo(v.daysAgo);
      addRow({
        ID: String(spId++), Name: path.basename(fileName), Titel: title, Dokumentnummer: docId, Dokumentart: 'Videos', Medientyp: 'Video',
        Arbeitsplatz: v.wp.join(';#'), Produktgruppe: [...new Set(v.prod.map((x) => GROUP_OF[x]))].join(';#'), Produkt: v.prod.join(';#'),
        Sprache: lang === 'de' ? 'Deutsch' : 'Englisch', Version: '1.0', Status: 'Veröffentlicht',
        'Gültig ab': deDay(modified), Geändert: deDate(modified), 'Geändert von': 'Musterfrau, Erika', Pfad: 'sites/gs-handbuch/Videos',
      });
    }
  }

  const csv = '﻿' + [COLUMNS, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
  fs.writeFileSync(path.join(OUT, 'metadata.csv'), csv);
  console.log(`Beispieldaten erzeugt: ${files} Word-Dateien, ${rows.length} Exportzeilen, Videos: ${ffmpeg ? 'ja' : 'nein'} → ${path.relative(ROOT, OUT)}`);
}

await main();
