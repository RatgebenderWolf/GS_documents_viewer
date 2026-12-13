# Architektur – Dokumentenportal (Prototyp)

Stand: 0.1.0 (13.12.2026) · Anforderungen: [requirements.md](requirements.md) · Änderungen: [CHANGELOG.md](CHANGELOG.md)

Dieses Dokument beschreibt, **wie** die App gebaut ist. Es wird bei jeder
strukturellen Änderung mitgepflegt.

## 1. Überblick

```
 Word/PDF/Video-Ordner ─┐
 SharePoint-Export      ├─► DocumentSource ──► Katalog ──► Suchindex (SQLite FTS5)
 (CSV/XLSX)             ┘   (austauschbar)      │
                                                ├─► Umwandlung: LibreOffice → PDF,
                                                │   ffmpeg → MP4/Vorschaubild, Volltext
                                                ▼
                                   Node-Server (Fastify): REST-API + SSE
                                                │   liefert PDF/Video, nie Word
                                                ▼
                                   React-Oberfläche (Vite): Suche, Filter,
                                   PDF.js-Viewer, Videoplayer, DE/EN
```

Ein einziger Node-Prozess. Alles läuft lokal, kein externer Dienst sieht
Dokumentinhalte (Anforderung 2.1).

| Bereich | Technik | Warum |
|---|---|---|
| Sprache | TypeScript (Server + Oberfläche) | gemeinsame Typen in `shared/types.ts` |
| Server | Node ≥ 20, Fastify 5 | schnell, wenig Abhängigkeiten, Range-Requests für Video |
| Suchindex | SQLite FTS5 (`better-sqlite3`) | persistent, BM25-Ranking, skaliert weit über 900 Dokumente |
| Word → PDF | LibreOffice headless | lokal, layouttreu (Tabellen, Bilder, Kopf-/Fußzeilen) |
| Video | ffmpeg (optional) | Umwandlung nicht browsertauglicher Formate, Vorschaubilder |
| Oberfläche | React 19, React Router 7, Vite | Standard, gut wartbar |
| PDF-Anzeige | PDF.js (`pdfjs-dist`, lokal gebündelt) | funktioniert auch auf iOS/Android |
| Dateiüberwachung | chokidar | Änderungen ohne Neustart |

## 2. Verzeichnisstruktur

```
config/app.config.yaml            zentrale Konfiguration (App-Name, Pfade, Spaltenzuordnung, Links …)
config/app.config.local.yaml      lokale Überschreibungen, z. B. echte Dokumente (git-ignoriert)
shared/types.ts                   API-Vertrag zwischen Server und Oberfläche
server/src/
  index.ts                        Start, CSP-Header, statische Auslieferung
  config.ts                       Laden + Zusammenführen der Konfiguration
  auth.ts                         Nahtstelle für spätere Anmeldung (Entra ID)
  service.ts                      hält Katalog, Index, Pipeline zusammen; Neuaufbau bei Änderungen
  source/types.ts                 Schnittstelle DocumentSource
  source/local.ts                 LocalFolderSource (Ordner + Export + Word-Eigenschaften)
  source/table.ts                 CSV-/XLSX-Leser
  source/docprops.ts              Word-Dokumenteigenschaften und Volltext aus .docx
  catalog/build.ts                Gruppierung, Hauptversionen, Sprachwahl
  catalog/normalize.ts            Falten (ä→ae), Datums-/Versions-/Sprachnormalisierung
  catalog/index-db.ts             SQLite: Volltextindex, Text-Cache, Fehlerliste, Ausschnitte
  catalog/query.ts                Filter (UND/ODER), Facettenzählung, Sortierung
  ingest/pipeline.ts              Warteschlange für Umwandlung und Textextraktion
  api/routes.ts                   REST-Endpunkte + Server-Sent Events
server/test/                      Unit-Tests (node:test)
web/src/
  theme.css                       Design-Tokens (Platzhalter für Doka-CD)
  styles.css                      Layout/Komponenten, nutzt nur Tokens
  i18n/{de,en}.json               Oberflächentexte
  lib/                            API-Client, App-Kontext (Konfiguration, SSE), Merkliste
  components/                     Kopfzeile, Suchfeld, Filter, Ergebnis, PDF-Viewer
  pages/                          Start, Suche, Dokument, Merkliste, Prüfansicht
scripts/generate-sample.ts        erzeugt Beispieldaten (Word, CSV, Videos)
data/sample/                      Beispieldaten (im Repo)
data/real/, cache/                echte Dokumente bzw. erzeugte Dateien (git-ignoriert)
```

## 3. Datenfluss

1. **Laden** (`DocumentSource.load`): Dateiliste + Exportzeilen. Spalten werden
   über `mapping` den App-Feldern zugeordnet. Word-Dokumenteigenschaften füllen
   Lücken; bei Widersprüchen gewinnt der Export. Dateien ohne Exportzeile werden
   nur übernommen, wenn ihre Dokumenteigenschaften eine Dokumentnummer liefern.
2. **Katalog** (`buildCatalog`):
   - Hauptversions-Prüfung: Status in `allowedStatus` **und** Version passt zu
     `versionPattern` (z. B. `2.0`, nicht `2.1`). Alles andere wird ausgeblendet
     und in der Prüfansicht mit Grund aufgeführt.
   - Gruppierung über die Dokumentnummer; je Sprache gewinnt die höchste gültige
     Hauptversion.
   - Mehrfachwerte (Arbeitsplatz, Produktgruppe, Produkt) werden über alle
     Sprachfassungen vereinigt; übrige Metadaten von der deutschen Fassung.
3. **Index**: je Sprachfassung eine FTS-Zeile (Titel, Metadaten, Inhalt), alles
   „gefaltet“ (klein, ä→ae, ß→ss, ohne Diakritika). Neuaufbau dauert bei ~900
   Dokumenten Millisekunden, weil Texte im Cache liegen.
4. **Pipeline**: plant fehlende Volltexte (schnell, direkt aus .docx) vor PDF-
   Umwandlungen ein. Öffnet jemand ein Dokument, wird dessen Umwandlung
   vorgezogen (`request`); die API wartet bis zu 25 s, sonst meldet sie 202 und
   die Oberfläche fragt nach.
5. **Aktualität**: chokidar meldet Änderungen am Ordner oder Export → Neuaufbau
   (gebündelt, 1,5 s) → Server-Sent Event `catalog` → Oberfläche lädt neu.

### Cache-Schlüssel

`sha1(relativer Pfad | Größe | Änderungszeit)`. Ändert sich eine Datei, ändert
sich der Schlüssel; das neue PDF entsteht unter neuem Namen, das alte wird beim
nächsten Abgleich gelöscht. Ein veraltetes PDF kann so nicht ausgeliefert werden.
Ist der Katalog leer (z. B. Export kurzzeitig nicht lesbar), wird nichts gelöscht.

### LibreOffice parallel

Jeder Worker-Platz nutzt ein eigenes LibreOffice-Profil
(`cache/lo-profile-N`); parallele Aufrufe mit demselben Profil schlagen fehl.
Anzahl: `conversion.concurrency`.

## 4. API

| Methode | Pfad | Zweck |
|---|---|---|
| GET | `/api/config` | App-Name, Filter, Sprachen, externe Links, Wert-Übersetzungen |
| GET | `/api/search` | `q`, `cat`, `type`, `wp`, `pg`, `prod`, `lang` (mehrfach), `sort`, `offset`, `limit`, `ui`, `ids` → Treffer + Facetten |
| GET | `/api/docs/:id` | Details inkl. Sprachfassungen und Umwandlungsstatus |
| GET | `/api/docs/:id/file?lang=&download=1` | PDF bzw. Video (Range-Requests); 202 solange in Arbeit |
| GET | `/api/docs/:id/poster?lang=` | Vorschaubild eines Videos |
| POST | `/api/docs/:id/retry?lang=` | fehlgeschlagene Umwandlung erneut versuchen |
| GET | `/api/review` | Prüfansicht (fehlende DE/EN, Ausgeblendetes, Fehler) |
| GET | `/api/events` | Server-Sent Events: `catalog`, `progress` |

Facetten werden „disjunktiv“ gezählt: Für jede Facette gelten alle **anderen**
Filter. So bleiben Alternativen innerhalb einer Facette sichtbar (ODER), und
Werte ohne Treffer verschwinden (UND über Facetten). Eine Hierarchie
Produktgruppe → Produkt ergibt sich daraus automatisch: Nach Wahl einer Gruppe
bleiben nur deren Produkte übrig.

## 5. Oberfläche

| Route | Inhalt |
|---|---|
| `/` | Suche, Arbeitsplätze, Dokumentarten, externe Links, Merkliste, zuletzt angesehen, kürzlich geändert |
| `/search?…` | Filter + Ergebnisliste; **gesamter Zustand in der URL** (teilbar, QR-Codes) |
| `/d/<Dokumentnummer>[?lang=xx]` | **Permalink**: aktuelle Hauptversion, Sprachwahl, Download, Drucken, Link kopieren |
| `/favorites` | Merkliste und Verlauf (localStorage) |
| `/review` | Prüfansicht für Redaktion/Administration |

- **Sprachwahl im Dokument**: `?lang=` → Oberflächensprache → `languages.fallback`
  (EN, dann DE) → erste vorhandene; bei Abweichung sichtbarer Hinweis.
- **Drucken**: am PC über unsichtbares iframe mit dem PDF; auf Mobilgeräten wird
  das PDF in einem neuen Tab geöffnet (iOS druckt keine iframes).
- **Merkliste/Verlauf** hinter der Schnittstelle `UserStore`; später serverseitig
  nach Anmeldung austauschbar.
- **i18n**: eigene kleine Lösung, JSON je Sprache; Metadaten-Werte über
  `valueLabels` in der Konfiguration übersetzbar.

## 6. Sicherheit und Vertraulichkeit

- Strikte Content-Security-Policy (`default-src 'self'`): Der Browser lädt nichts
  von fremden Servern und sendet nichts dorthin. Keine CDNs, keine Webfonts von
  außen, kein Tracking.
- Word-Dateien werden nie ausgeliefert, nur PDF/Video.
- Suchbegriffe werden vor der FTS-Abfrage auf Buchstaben/Ziffern reduziert (keine
  Syntax-Einschleusung). Treffer-Markierung ohne `innerHTML`.
- `.gitignore` schließt `cache/`, `data/real/`, alles unter `data/` außer
  `data/sample/` sowie `config/*.local.yaml` aus.
- Server lauscht standardmäßig nur auf `127.0.0.1`.

## 7. Erweiterungspunkte (Ausbaustufen, Abschnitt 8 der Anforderungen)

| Ausbau | Ansatzpunkt |
|---|---|
| SharePoint / Microsoft 365 | neue Klasse `SharePointGraphSource implements DocumentSource` (Graph-API: Listenelemente + Felder, Versionsinfo `_UIVersionString`, Datei-Download in den Cache, Delta-Abfrage statt chokidar). In `index.ts` statt `LocalFolderSource` instanziieren. |
| Anmeldung (Microsoft-Konto) | `server/src/auth.ts` (Token prüfen, `request.user`), im Browser MSAL; `UserStore` serverseitig |
| Offline | Service Worker, der Katalog + angesehene PDFs zwischenspeichert |
| QR-Codes | bereits möglich: jede Filteransicht ist eine URL |
| Viele Nutzer | Prozess hinter Reverse-Proxy; Cache/Index auf persistentem Volume; Umwandlung ggf. als eigener Worker-Dienst |
| Weitere Metadatenfelder | Eintrag unter `mapping` → erscheint automatisch in der Dokumentansicht (`extra`) und in der Suche |

## 8. Umsetzungsstand der Abnahmekriterien (Abschnitt 11)

| Kriterium | Stand |
|---|---|
| Läuft lokal im Browser auf PC, Tablet, Smartphone | umgesetzt (responsiv, geprüft mit 1366 px und 390 px Breite) |
| Mehrere Filter kombinierbar, sofortige Aktualisierung | umgesetzt |
| Suche über Titel und Metadaten; Volltext | umgesetzt, inkl. Volltext mit Textausschnitt |
| PDF im Browser, Download, Drucken | umgesetzt (PDF.js) |
| Neue/geänderte Word-Dateien erscheinen automatisch als PDF | umgesetzt (Dateiüberwachung + Cache-Schlüssel) |
| Nur Hauptversionen | umgesetzt (Status + Versionsmuster, konfigurierbar) |
| Sprachfassungen gruppiert, umschaltbar, Fallback | umgesetzt |
| Oberfläche DE/EN | umgesetzt, Auswahl wird gespeichert |
| Favoriten und „zuletzt angesehen“ | umgesetzt (Browser-Speicher) |
| Videos in der App abspielbar | umgesetzt |
| Fester Link, übersteht neue Version/Umbenennung | umgesetzt (`/d/<Dokumentnummer>`) |
| Externe Links ohne Codeänderung | umgesetzt (`externalLinks` in der Konfiguration) |
| Metadaten aus SharePoint-Export (Excel/CSV) | umgesetzt (CSV und XLSX; `.iqy` aus „In Excel exportieren“ wird nicht unterstützt) |
| Echte Dokumente über konfigurierbaren Pfad, von Git ausgeschlossen | umgesetzt |
| README mit Start, Konfiguration, Austausch der Beispieldaten | umgesetzt |

## 9. Bekannte Grenzen

- Tippfehlertoleranz (Kann) ist nicht umgesetzt; die Suche findet Wortanfänge
  (Präfixsuche) und ist unempfindlich gegen Groß-/Kleinschreibung und Umlaute.
- Volltext für `.doc` (altes Format) und Quell-PDFs nur, wenn `pdftotext`
  (poppler-utils) installiert ist.
- Die Erstumwandlung vieler Dokumente dauert (ca. 1 s je Dokument und Worker).
  Die App ist währenddessen nutzbar; angefragte Dokumente werden vorgezogen.
- Merkliste und Verlauf liegen nur im jeweiligen Browser.
