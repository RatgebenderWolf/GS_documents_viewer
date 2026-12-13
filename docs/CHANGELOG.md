# Changelog

Alle nennenswerten Änderungen an diesem Projekt. Format angelehnt an
[Keep a Changelog](https://keepachangelog.com/de/1.1.0/), Versionierung nach
[Semantic Versioning](https://semver.org/lang/de/).

## [Unveröffentlicht]

## [0.1.0] – 2026-12-13

Erster lauffähiger Prototyp.

### Hinzugefügt
- Node-Server (Fastify) mit austauschbarer Datenquelle `DocumentSource`;
  `LocalFolderSource` liest einen lokalen Ordner und einen SharePoint-Export
  (CSV/XLSX), ergänzt um Word-Dokumenteigenschaften (Export hat Vorrang).
- Konfigurierbare Spaltenzuordnung, Kategorien, Sprachen, Hauptversionsregel,
  externe Links und App-Name in `config/app.config.yaml`; lokale Überschreibung
  per `config/app.config.local.yaml`.
- Katalog: Gruppierung der Sprachfassungen über die Dokumentnummer, nur aktuelle
  Hauptversionen, Mehrfachwerte für Arbeitsplatz/Produktgruppe/Produkt.
- Suche mit SQLite FTS5: Titel, Dokumentnummer, Metadaten und Volltext;
  unempfindlich gegen Groß-/Kleinschreibung und Umlaut-Schreibweisen;
  Textausschnitte mit hervorgehobenem Treffer.
- Filter mit Trefferzahlen (UND zwischen, ODER innerhalb der Filter), Zustand in
  der URL.
- Automatische, lokale Umwandlung Word → PDF mit LibreOffice; Dateiüberwachung
  übernimmt neue oder geänderte Dateien ohne Neustart; versionierter Cache
  verhindert veraltete PDFs.
- Videos: Wiedergabe in der App (Range-Requests), Vorschaubilder und bei Bedarf
  Umwandlung nach MP4 mit ffmpeg.
- Oberfläche (React): Startseite, Suche mit Filtern (auf dem Smartphone
  ausklappbar), Dokumentansicht mit PDF.js, Sprachumschaltung mit Fallback-
  Hinweis, Download mit sprechendem Dateinamen, Drucken, „Link kopieren“,
  Permalinks `/d/<Dokumentnummer>`.
- Merkliste und „zuletzt angesehen“ (Browser-Speicher), Oberfläche DE/EN
  (Auswahl wird gespeichert), Live-Aktualisierung per Server-Sent Events.
- Prüfansicht: fehlende DE/EN-Fassungen, ausgeblendete Entwürfe und
  Nebenversionen, Exportzeilen ohne Datei, Dateien ohne Metadaten,
  Umwandlungsfehler.
- Strikte Content-Security-Policy, keine externen Ressourcen; `.gitignore`
  schließt echte Dokumente, Cache und lokale Konfiguration aus.
- Beispieldaten-Generator: 40 Dokumente/Videos in bis zu fünf Sprachen mit allen
  Sonderfällen aus Abschnitt 9 der Anforderungen.
- Dokumentation: README (mit KI-Hinweis), Architektur, Changelog; Unit-Tests für
  Kernlogik.
