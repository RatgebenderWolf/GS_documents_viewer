import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildCatalog, majorVersionProblem, pickVersion } from '../src/catalog/build';
import { makeSnippet, queryTerms } from '../src/catalog/index-db';
import { compareVersions, fold, normalizeLanguage, parseDate, splitMulti } from '../src/catalog/normalize';
import { loadConfig } from '../src/config';
import { mapRow } from '../src/source/local';
import { readCsv } from '../src/source/table';
import type { SourceItem } from '../src/source/types';

const cfg = loadConfig();

test('fold: Umlaute und Diakritika', () => {
  assert.equal(fold('Prüfprotokoll Größe'), 'pruefprotokoll groesse');
  assert.equal(fold('Čeština Łódź'), 'cestina lodz');
  assert.deepEqual(queryTerms('Prüf-Protokoll "x" OR *'), ['pruef', 'protokoll', 'x', 'or']);
});

test('Snippet markiert Treffer im Originaltext', () => {
  const s = makeSnippet('Bitte das Prüfprotokoll ausfüllen.', 'pruefprotokoll');
  assert.ok(s?.includes('[[Prüfprotokoll]]'), s);
});

test('Mehrfachwerte, Datum, Versionen, Sprachen', () => {
  assert.deepEqual(splitMulti('A;#B; C', ';#|;'), ['A', 'B', 'C']);
  assert.deepEqual(splitMulti('12;#Reinigung', ';#|;'), ['Reinigung']);
  assert.equal(parseDate('03.11.2026 14:05')?.slice(0, 10), new Date(2026, 10, 3, 14, 5).toISOString().slice(0, 10));
  assert.ok(compareVersions('10.0', '2.0') > 0);
  assert.equal(normalizeLanguage('Englisch', cfg.languages.aliases), 'en');
  assert.equal(normalizeLanguage('CZ', cfg.languages.aliases), 'cs');
});

test('Nur Hauptversionen', () => {
  const mv = cfg.majorVersion;
  assert.equal(majorVersionProblem({ status: 'Veröffentlicht', version: '2.0' }, mv), undefined);
  assert.match(majorVersionProblem({ status: 'Entwurf', version: '2.1' }, mv)!, /Entwurf/);
  assert.match(majorVersionProblem({ status: 'Veröffentlicht', version: '2.1' }, mv)!, /Nebenversion/);
  assert.match(majorVersionProblem({ version: '1.0' }, mv)!, /kein Status/);
});

test('CSV mit Semikolon/Komma und Spaltenzuordnung', () => {
  const rows = readCsv('﻿Name;Dokumentnummer;Arbeitsplatz\r\na.docx;X-1;"A;#B"\r\n');
  assert.equal(rows.length, 1);
  const f = mapRow(rows[0], cfg.mapping);
  assert.equal(f.docId, 'X-1');
  assert.equal(f.workplaces, 'A;#B');
});

const item = (ref: string, fields: Record<string, string>): SourceItem => ({
  ref, fileName: ref, extension: '.docx', size: 1, modifiedMs: 0, fields, hasMetadataRow: true,
});

test('Katalog: Gruppierung, Hauptversion, Fallback', () => {
  const base = { docId: 'D-1', status: 'Veröffentlicht', category: 'Sanierungsanleitung' };
  const cat = buildCatalog(
    {
      items: [
        item('a_de.docx', { ...base, language: 'Deutsch', version: '1.0', title: 'Alt', workplaces: 'Reinigung' }),
        item('b_de.docx', { ...base, language: 'Deutsch', version: '2.0', title: 'Neu', workplaces: 'Reinigung;#Lackierung' }),
        item('c_de.docx', { ...base, language: 'Deutsch', version: '2.1', title: 'Entwurf', status: 'Entwurf' }),
        item('d_fr.docx', { ...base, language: 'FR', version: '2.0', title: 'Nouveau' }),
      ],
      rowsWithoutFile: [],
      filesWithoutMetadata: [],
    },
    cfg,
  );
  assert.equal(cat.docs.size, 1);
  const doc = cat.docs.get('D-1')!;
  assert.deepEqual([...doc.versions.keys()].sort(), ['de', 'fr']);
  assert.equal(doc.versions.get('de')!.title, 'Neu');
  assert.deepEqual(doc.workplaces, ['Lackierung', 'Reinigung']);
  assert.equal(cat.hidden.length, 2);
  const en = pickVersion(doc, 'en', cfg.languages.fallback);
  assert.equal(en.version.lang, 'de');
  assert.equal(en.isFallback, true);
});
