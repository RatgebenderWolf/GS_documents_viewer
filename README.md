# GS Handbuch – Dokumentenportal für Niederlassungen (Prototyp)

Web-App, mit der Mitarbeiter in Niederlassungen Dokumente und Videos für ihren
Arbeitsplatz oder ein Produkt finden, im Browser lesen, herunterladen und drucken.
„GS Handbuch“ ist ein Arbeitstitel und in `config/app.config.yaml` änderbar.

> **KI-Hinweis:** Dieses Projekt wurde mit Unterstützung von KI erstellt
> (Claude Code, Anthropic). Code, Beispieldaten und Dokumentation sind
> KI-generiert und von Menschen zu prüfen. Die Beispieldokumente enthalten
> **keine echten Doka-Inhalte**. Produktnamen dienen nur als Platzhalter, alle
> technischen Werte sind erfunden.

- Anforderungen: [docs/requirements.md](docs/requirements.md)
- Architektur: [docs/architecture.md](docs/architecture.md)
- Änderungen: [docs/CHANGELOG.md](docs/CHANGELOG.md)

## Voraussetzungen

| Software | Wozu | Pflicht |
|---|---|---|
| Node.js ≥ 20 | Server und Build | ja |
| LibreOffice | Word → PDF (lokal, headless) | ja, für die PDF-Anzeige |
| ffmpeg | Vorschaubilder; Umwandlung von Videos, die kein MP4/WebM sind | optional |
| poppler-utils (`pdftotext`) | Volltext für `.doc` und Quell-PDFs | optional |

Ubuntu/Debian: `sudo apt install libreoffice-writer-nogui ffmpeg poppler-utils`
Windows: LibreOffice installieren und in der Konfiguration
`conversion.soffice: "C:/Program Files/LibreOffice/program/soffice.exe"` setzen.

## Start

```bash
npm install
npm start            # baut die Oberfläche und startet den Server
```

Danach **http://localhost:3000** öffnen. Beim ersten Start werden die PDFs im
Hintergrund erzeugt. Die App ist sofort nutzbar; ein geöffnetes Dokument wird
vorgezogen.

Entwicklung mit automatischem Neuladen:

```bash
npm run dev          # Server :3000 + Vite :5173 → http://localhost:5173
```

Weitere Befehle: `npm test` (Unit-Tests), `npm run typecheck`, `npm run sample`
(Beispieldaten neu erzeugen).

### Auf Tablet oder Smartphone testen

In `config/app.config.local.yaml` `server: { host: 0.0.0.0 }` setzen, neu
starten und im Gerät `http://<IP-des-Rechners>:3000` öffnen (gleiches WLAN).
Der Server ist dann im ganzen lokalen Netz erreichbar.

## Konfiguration

Alles Wichtige steht in **`config/app.config.yaml`** (mit Kommentaren):

- `appName`: Name der App
- `data.documentsDir`, `data.metadataFile`, `data.cacheDir`: Pfade
- `mapping`: welche Spalte im SharePoint-Export welches Feld ist. Neue Felder
  lassen sich hier ergänzen und erscheinen dann in der Dokumentansicht.
- `majorVersion`: woran eine Hauptversion erkannt wird (Status + Versionsmuster)
- `languages`: Sprachcodes, Bezeichnungen, Fallback-Reihenfolge
- `categories`: Reihenfolge der Dokumentarten (nicht abschließend; neue Werte
  aus dem Export erscheinen automatisch)
- `valueLabels`: englische Bezeichnungen für Kategorien, Arbeitsplätze usw.
- `externalLinks`: Buttons zu externen Seiten (Beschriftung DE/EN, URL, Symbol)
- `newDays`: ab wann ein Dokument als „neu“ gilt

Lokale Abweichungen gehören in `config/app.config.local.yaml`. Diese Datei ist
von Git ausgeschlossen, als Vorlage dient `config/app.config.local.example.yaml`.
Alternativ gibt es Umgebungsvariablen: `GS_DOCUMENTS_DIR`, `GS_METADATA_FILE`,
`GS_CACHE_DIR`, `PORT`, `HOST`, `GS_CONFIG`.

Farben, Schrift und Logo: `web/src/theme.css` (Platzhalter, bis das Doka
Corporate Design vorliegt).

## Echte Dokumente einbinden

> Echte Dokumente dürfen **nie** in Git oder an externe Dienste gelangen. Die
> App arbeitet vollständig lokal. `cache/`, `data/real/` und
> `config/*.local.yaml` sind per `.gitignore` ausgeschlossen.

1. In SharePoint die Bibliotheksansicht öffnen und mit **„Exportieren → In
   CSV-Datei exportieren“** die Metadaten exportieren. Die Ansicht sollte alle
   benötigten Spalten enthalten, also Name, Dokumentnummer, Dokumentart,
   Arbeitsplatz, Produktgruppe, Produkt, Sprache, Version, Status und Geändert.
   Auch eine `.xlsx` funktioniert. Die `.iqy`-Datei aus „In Excel exportieren“
   dagegen nicht; sie vorher in Excel öffnen und als `.xlsx` speichern.
2. Die Word-Dateien (und Videos) in einen Ordner kopieren, z. B. `data/real/documents/`
   oder einen Ordner außerhalb des Projekts.
3. `config/app.config.local.example.yaml` nach `config/app.config.local.yaml`
   kopieren und die Pfade eintragen:
   ```yaml
   data:
     documentsDir: ./data/real/documents
     metadataFile: ./data/real/export.csv
     cacheDir: ./cache/real
   ```
4. Heißen die Spalten anders als in den Beispieldaten, `mapping` in der lokalen
   Datei anpassen, z. B. `mapping: { docId: { column: "Doc-Nr." } }`.
5. `npm start`. In der **Prüfansicht** (Link unten rechts) prüfen, ob alles
   zugeordnet wurde. Dort stehen fehlende Sprachfassungen, ausgeblendete
   Entwürfe, Zeilen ohne Datei und Dateien ohne Metadaten.

Zurück zu den Beispieldaten: `config/app.config.local.yaml` umbenennen oder löschen.

Vor jedem Commit kurz prüfen: `git status` darf keine Dateien aus `data/real/`
oder `cache/` zeigen.

## Beispieldaten

`data/sample/` enthält 40 Dokumente bzw. Videos in 103 Sprachfassungen sowie
`metadata.csv` im Stil eines SharePoint-Exports. Erzeugt werden sie mit
`npm run sample` (`scripts/generate-sample.ts`). Abgedeckte Sonderfälle:

| Fall | Beispiel |
|---|---|
| Fünf Sprachen (DE, EN, FR, CS, PL) | SA-1010 |
| Fehlende englische Fassung → Fallback-Hinweis | SA-1050 |
| Nur Englisch | BA-1030 |
| Neuere Version nur als Entwurf (3.1) → angezeigt wird 3.0 | SA-1010 |
| Ältere Hauptversion (1.0) neben aktueller (2.0) | SA-1030 |
| Reiner Entwurf (0.3) → nicht sichtbar | MA-1030 |
| Nur Word-Dokumenteigenschaften, keine Exportzeile | AI-1020 |
| Datei ohne Metadaten / Exportzeile ohne Datei | Prüfansicht |
| Videos | VID-1010 … VID-1030 |

## Projektstruktur (Kurzfassung)

```
config/        Konfiguration
server/        Node-Server (Fastify): Datenquelle, Katalog, Suche, Umwandlung, API
web/           Oberfläche (React + Vite)
shared/        gemeinsame Typen (API-Vertrag)
scripts/       Beispieldaten-Generator
data/sample/   Beispieldaten
docs/          Anforderungen, Architektur, Changelog
```

Details: [docs/architecture.md](docs/architecture.md).
