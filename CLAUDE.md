# Hinweise für die Arbeit an diesem Repository

Dokumentenportal für Niederlassungen (Prototyp). Sprache der Dokumentation,
Oberflächentexte und Code-Kommentare: Deutsch.

## Dokumentation immer mitpflegen

Bei **jeder** Änderung, die Verhalten, Struktur oder Anforderungen betrifft:

- `docs/CHANGELOG.md`: Eintrag unter `[Unveröffentlicht]` (Hinzugefügt /
  Geändert / Behoben / Entfernt). Bei einem Release Abschnitt mit Version und
  Datum anlegen und `version` in `package.json` anheben.
- `docs/architecture.md`: bei neuen Modulen, geänderten Datenflüssen, API-
  Endpunkten, Konfigurationsschlüsseln oder Erweiterungspunkten; Abschnitt 8
  (Umsetzungsstand) aktuell halten.
- `docs/requirements.md`: wenn der Auftraggeber Anforderungen ändert oder
  offene Punkte (Abschnitt 10) klärt. Änderungen unten im Abschnitt
  „Änderungen an diesem Dokument“ vermerken.
- `README.md`: bei geänderten Start-, Konfigurations- oder Installationsschritten.
  Der KI-Hinweis im README bleibt erhalten.

## Vertraulichkeit

- Niemals Dateien aus `data/real/`, `cache/` oder `config/*.local.yaml`
  committen oder an externe Dienste senden.
- Keine externen Ressourcen in die Oberfläche (CDN, Webfonts, Analytics); die
  Content-Security-Policy in `server/src/index.ts` erzwingt das.

## Prüfen vor dem Commit

```bash
npm run typecheck && npm test && npm run build
```
