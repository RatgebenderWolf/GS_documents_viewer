# Requirements – Dokumentenportal für Niederlassungen (Prototyp)

## 1. Ziel und Kontext

Gesucht ist eine Web-App für die Doka GmbH, die im Browser läuft und keine Installation braucht. Mitarbeiter in den Niederlassungen sollen damit schnell die Dokumente finden, die sie für ihren Arbeitsplatz oder ein bestimmtes Produkt brauchen, und sie lesen, herunterladen und drucken können.

Heute liegen ca. **882 Dokumente** als Word-Dateien in SharePoint, dazu kommen **Videos**. Die Zuordnung zu Dokumentart, Arbeitsplatz, Produktgruppe und Produkt ist dort als Metadaten (Spalten der Bibliothek) gepflegt.

Im Moment wird eine PowerApp namens **„GS Handbuch“** genutzt. Die neue App soll sie langfristig ersetzen. „GS Handbuch“ ist nur ein Arbeitstitel, der Name muss an einer zentralen Stelle änderbar sein.

Die bestehende App bietet heute diese Kategorien als Filter an:

- Qualitätsstandard
- Sanierungsanleitung
- Verpackungsanleitung
- Inspektionsanleitung
- Qualitätscheck Yard
- Videos
- Auslieferung
- Verpackungsmaterial
- Sicherheitsunterweisung
- Niederlassung
- Ausstattung
- Betriebsanleitung
- Montageanleitung
- Umbauanleitung
- Produktdatenblatt
- Schaltplan
- Allgemeine Infos

Ob alle Kategorien so bleiben, ist noch offen. Die Liste darf deshalb **nicht fest einprogrammiert** sein, sondern kommt aus den Metadaten bzw. einer Konfiguration.

Dieses Dokument beschreibt **was** die App können soll und nicht **wie** sie gebaut wird. Technologie, Architektur und Bibliotheken sind frei wählbar. Wo es Hinweise zur Umsetzung gibt, sind sie als Empfehlung gemeint.

## 2. Umfang des Prototyps

- Der Prototyp läuft **lokal** auf dem Rechner des Auftraggebers.
- SharePoint wird **noch nicht** angebunden, weil für das Test-Konto keine Admin-Rechte vorhanden sind.
- Die Dokumente kommen zunächst aus einem **lokalen Ordner**.
- Die Metadaten kommen aus einem **Excel- oder CSV-Export der SharePoint-Bibliothek**. Den kann der Auftraggeber ohne Admin-Rechte über „Exportieren“ in der Bibliotheksansicht erstellen. Die Zuordnung von Spaltennamen zu Feldern der App muss konfigurierbar sein, weil die genauen Spaltennamen noch nicht feststehen.
- Zusätzlich darf die App Metadaten aus den Dokumenteigenschaften der Word-Dateien lesen, wenn sie dort vorhanden sind. Bei Widersprüchen gilt der Export als maßgeblich.
- Die Datenquelle muss **austauschbar** gekapselt sein, damit SharePoint (Microsoft 365) später ohne Umbau der Oberfläche angeschlossen werden kann.
- Die App ist **nur lesend**. Dokumente werden weiterhin in SharePoint erstellt und gepflegt.

### 2.1 Vertraulichkeit der echten Dokumente (wichtig)

- Für die Entwicklung werden **Beispieldokumente** mit realen, öffentlich bekannten Doka-Produktnamen erzeugt (siehe Abschnitt 9).
- Danach testet der Auftraggeber den Prototyp lokal mit **echten Dokumenten**. Diese dürfen **niemals** an externe Dienste gehen. Das gilt für Cloud-Konvertierung, externe Such- oder KI-Dienste, Analytics und CDNs, die Dokumentinhalte sehen.
- Der Ordner mit echten Dokumenten und alle daraus erzeugten Dateien (PDFs, Suchindex, Vorschaubilder) müssen vom Versionsverwaltungssystem ausgeschlossen sein, zum Beispiel per `.gitignore`. Nichts davon darf auf GitHub landen.
- Wie man den Pfad zum echten Dokumentenordner einstellt, soll einfach und dokumentiert sein.

## 3. Nutzer und Geräte

- **Nutzer:** Mitarbeiter in Niederlassungen, insgesamt viele Nutzer. Grundsätzlich sehen alle alle freigegebenen Dokumente.
- **Anmeldung:** Die bestehende App verlangt eine Anmeldung mit dem Microsoft-Konto. Die Zielversion soll das auch so machen. Für den Prototyp gibt es **keine Anmeldung und keine Rechteverwaltung**, die Anmeldung muss aber später ohne Umbau ergänzt werden können.
- **Geräte:** PC, Tablet und Smartphone. Die Oberfläche muss responsiv und gut per Touch bedienbar sein, mit ausreichend großen Bedienelementen.
- **Oberflächensprachen:** Deutsch und Englisch, umschaltbar. Die gewählte Sprache wird gespeichert.

## 4. Datenmodell (fachlich)

### 4.1 Dokument

Ein Dokument ist eine fachliche Einheit, zum Beispiel „Sanierungsanweisung Framax Xlife Rahmen“. Es kann in mehreren Sprachfassungen vorliegen.

| Feld | Beschreibung |
|---|---|
| Titel | pro Sprache |
| Dokumentnummer / ID | eindeutig, wenn vorhanden |
| Dokumentart / Kategorie | siehe Liste in Abschnitt 1, konfigurierbar |
| Medientyp | Dokument oder Video |
| Arbeitsplätze | **mehrere** möglich |
| Produktgruppen | **mehrere** möglich |
| Produkte | **mehrere** möglich |
| Sprachfassungen | jede mit eigener Word-Datei bzw. eigenem PDF |
| Version | Versionsnummer |
| Gültig ab / Änderungsdatum | wird angezeigt |
| Status | nur **Hauptversionen** werden angezeigt (siehe 4.3) |

Die Liste der Felder soll leicht erweiterbar sein, weil die genaue Metadaten-Struktur aus SharePoint noch geklärt wird.

### 4.2 Sprachen der Dokumente

- Grundsätzlich gibt es jedes Dokument auf **Deutsch und Englisch**.
- Manche Dokumente gibt es zusätzlich in **weiteren Landessprachen**. Die Liste der Sprachen ist offen und nicht fest einprogrammiert.
- Sprachfassungen desselben Dokuments werden **gruppiert** angezeigt, also ein Eintrag mit wählbaren Sprachen und nicht mehrere getrennte Treffer.
- Standardmäßig öffnet sich die Fassung in der Oberflächensprache. Gibt es sie nicht, wird auf Englisch ausgewichen, dann auf Deutsch. Dabei erscheint ein sichtbarer Hinweis.
- Fehlt bei einem Dokument die deutsche oder englische Fassung, soll das in einer Admin- oder Prüfansicht sichtbar sein. Nice-to-have.

### 4.3 Nur Hauptversionen

- Während ein Dokument erstellt oder geändert wird, gibt es Zwischenversionen (Entwürfe). Diese dürfen für Mitarbeiter **nicht sichtbar** sein.
- Angezeigt wird immer **nur die aktuelle Hauptversion** eines Dokuments. Bei SharePoint ist das typischerweise eine „Major Version“, zum Beispiel 2.0 statt 2.3.
- Im Prototyp wird das über ein Metadatenfeld (Status oder Versionsart) abgebildet. Dokumente ohne gültige Hauptversion erscheinen nicht.

## 5. Funktionale Anforderungen

Priorität: **Muss**, **Soll** oder **Kann**.

### 5.1 Filtern (Kernfunktion) – Muss

- Filter nach **Dokumentart, Arbeitsplatz, Produktgruppe, Produkt und Sprache**.
- **Mehrere Filter gleichzeitig.** Zwischen verschiedenen Filtern gilt UND, mehrere Werte im selben Filter gelten als ODER.
- Die Filterwerte kommen dynamisch aus den vorhandenen Metadaten.
- Für jeden Filterwert wird angezeigt, wie viele Treffer es gibt.
- Werte ohne Treffer bei der aktuellen Auswahl sind ausgeblendet oder deaktiviert.
- Wählt man eine Produktgruppe, sollen sich die Produkte darauf einschränken, falls es eine Hierarchie gibt (noch offen, siehe Abschnitt 10).
- Aktive Filter sind sichtbar und lassen sich einzeln oder alle auf einmal zurücksetzen.
- Der Filterzustand steht in der URL. So kann man eine gefilterte Ansicht als Link teilen oder als Lesezeichen speichern.
- Auf dem Smartphone liegen die Filter in einem ausklappbaren Bereich und verdecken nicht dauerhaft die Ergebnisliste.

### 5.2 Suche – Muss

- Ein Suchfeld durchsucht Titel, Dokumentnummer und Metadaten.
- **Volltextsuche im Dokumentinhalt** – **Soll**, ausdrücklich gewünscht.
- Suche und Filter lassen sich kombinieren.
- Die Suche verträgt kleine Abweichungen, zum Beispiel Groß- und Kleinschreibung sowie Umlaute („ae“ statt „ä“). Tippfehlertoleranz ist **Kann**.
- Treffer im Inhalt zeigen einen kurzen Textausschnitt mit hervorgehobenem Suchbegriff. **Soll**
- Die Suche funktioniert in allen Dokumentsprachen.

### 5.3 Ergebnisliste – Muss

- Jeder Eintrag zeigt Titel, Dokumentart, Dokumentnummer, Datum, verfügbare Sprachen und die wichtigsten Zuordnungen (Arbeitsplatz/Produkt).
- Sortierung nach Relevanz (bei einer Suche), Titel oder Datum.
- Die Liste bleibt bei rund 500 Dokumenten flüssig, auch mit späterem Wachstum.
- Dokumente, die in den letzten X Tagen geändert wurden, sind als „neu/geändert“ markiert. **Kann**

### 5.4 Dokument ansehen – Muss

- Dokumente werden **als PDF im Browser** angezeigt, ohne Download oder Installation, auch auf Tablet und Smartphone.
- Die Sprachfassung lässt sich direkt in der Ansicht wechseln.
- Neben dem Dokument werden die Metadaten angezeigt.
- Nutzer bekommen **nie die Word-Datei**, sondern nur das PDF.

### 5.5 PDF-Download und Drucken – Muss

- Das angezeigte PDF lässt sich herunterladen. Der Dateiname ist sinnvoll, zum Beispiel Dokumentnummer, Titel und Sprache.
- Das Dokument lässt sich direkt drucken.

### 5.6 Word → PDF – Muss

- Die Quelldateien sind Word-Dokumente. Die App muss daraus PDFs bereitstellen.
- Die Umwandlung läuft **automatisch**. Neue oder geänderte Word-Dateien sollen ohne manuellen Schritt als aktuelles PDF erscheinen. So liegt nie ein veraltetes PDF herum.
- Die Umwandlung muss **lokal** laufen, ohne externe Cloud-Dienste (siehe 2.1).
- Das Layout soll möglichst originalgetreu bleiben (Tabellen, Bilder, Kopf- und Fußzeilen).

### 5.7 Videos – Soll

- Videos (heute ebenfalls in SharePoint) werden wie Dokumente gefiltert, gesucht und angezeigt.
- Sie lassen sich **direkt in der App abspielen**, ohne Download und auch auf Tablet und Smartphone.
- Videos haben dieselben Metadaten wie Dokumente (Kategorie, Arbeitsplatz, Produkt, Sprache, Datum).
- Im Prototyp kommen die Videos aus dem lokalen Ordner.

### 5.8 Feste Links (Permalinks) – Muss

- Jedes Dokument und jedes Video hat eine **dauerhafte, gleichbleibende URL**.
- Der Link muss gültig bleiben, wenn das Dokument eine neue Hauptversion bekommt, umbenannt oder verschoben wird. Er zeigt dann immer auf die **aktuelle** Hauptversion.
- Grundlage ist eine stabile ID, zum Beispiel die Dokumentnummer, und nicht der Dateiname oder Speicherort.
- Ein Link kann optional auf eine bestimmte Sprachfassung zeigen.
- Ein Button „Link kopieren“ steht beim Dokument.
- So lassen sich Links in anderen Systemen posten und bleiben dort aktuell.

### 5.9 Externe Links – Muss

- Die App zeigt Buttons zu externen Zielen, zum Beispiel zur SharePoint-Seite „GS News“ oder zu anderen internen Systemen.
- Diese Links werden **zentral konfiguriert** (Beschriftung DE/EN, Ziel-URL, optional ein Symbol), ohne Code zu ändern.

### 5.10 Favoriten und zuletzt angesehen – Soll

- Nutzer können Dokumente als Favoriten markieren.
- Eine Liste zeigt die zuletzt angesehenen Dokumente.
- Ohne Anmeldung reicht im Prototyp das Speichern im Browser des jeweiligen Geräts.

### 5.11 Startseite – Soll

- Einstieg mit Suchfeld und Schnellzugriff auf Kategorien oder Arbeitsplätze.
- Buttons für externe Links (siehe 5.9).
- Favoriten, zuletzt angesehene und kürzlich geänderte Dokumente.

## 6. Nicht-funktionale Anforderungen

- **Keine Installation:** Ein aktueller Browser reicht (Edge, Chrome, Safari, auch mobil).
- **Performance:** Filtern und Suchen sollen sich bei rund 900 Dokumenten und wachsendem Bestand sofort anfühlen. PDFs und Videos öffnen ohne lange Wartezeit.
- **Aktualität:** Änderungen an Dokumenten (ca. alle 2 Wochen, neue Dokumente kommen laufend dazu) werden ohne Neustart oder manuelles Eingreifen übernommen.
- **Skalierbarkeit:** Später nutzen viele Mitarbeiter die App, und die Dokumentenmenge wächst. Die Architektur darf das nicht verbauen.
- **Bedienbarkeit:** Selbsterklärend für Mitarbeiter ohne Schulung, gut lesbar, mit hohen Kontrasten für Hallen- und Werkstattumgebung.
- **Barrierearmut:** Grundlegende Accessibility (Tastaturbedienung, ausreichende Kontraste, Alternativtexte).
- **Mehrsprachigkeit:** Alle Texte der Oberfläche liegen übersetzbar vor, Deutsch und Englisch. Weitere Sprachen sollen sich leicht ergänzen lassen.
- **Datenschutz:** Kein Tracking und keine externen Dienste, die Dokumentinhalte sehen.

## 7. Design

- Die App soll im **Doka Corporate Design** erscheinen, mit Doka-Farben und Doka-Schrift.
- Die genauen Farbwerte, die Schrift und das Logo liefert der Auftraggeber. Bis dahin werden **Platzhalter-Variablen** verwendet, die an einer zentralen Stelle austauschbar sind (Design-Tokens oder Theme-Datei).
- Wirkung: klar, sachlich, industriell, mit Fokus auf Inhalt und nicht auf Dekoration.

## 8. Spätere Ausbaustufen (nicht im Prototyp, aber nicht verbauen)

- Anbindung an **SharePoint / Microsoft 365** als Datenquelle, einschließlich Metadaten und Versionsstatus.
- **Anmeldung** mit Microsoft-Konto, zum Beispiel für Favoriten über Geräte hinweg.
- **Offline-Nutzung** für Bereiche mit schlechtem WLAN.
- QR-Codes an Arbeitsplätzen, die direkt eine gefilterte Ansicht öffnen. Das wird durch Filter in der URL (5.1) schon vorbereitet.
- Gespeicherte Filter oder persönliche Standardansicht.
- Betrieb für viele Nutzer. Die Zielumgebung ist noch offen.

## 9. Beispieldaten für die Entwicklung

Es soll ein Satz von ca. **30–50 Beispieldokumenten** im Word-Format mit passenden Metadaten erzeugt werden. Er soll alle Fälle abdecken:

- Verschiedene Kategorien aus der Liste in Abschnitt 1
- Einige kurze Beispielvideos, zum Beispiel einfache generierte Clips
- Eine Beispiel-Metadatendatei im Format eines SharePoint-Exports
- Dokumente mit mehreren Arbeitsplätzen bzw. Produkten
- Deutsch- und Englisch-Fassungen sowie einige zusätzliche Sprachen, zum Beispiel FR, CS und PL
- Einzelne Dokumente mit fehlender Sprachfassung, um den Fallback zu testen
- Einzelne Dokumente nur als Entwurf bzw. Nebenversion, die **nicht** erscheinen dürfen
- Unterschiedliche Datumsangaben

Inhaltlich sollen die Beispieldokumente nach echten Anweisungen klingen, mit Überschriften, Schritten und Tabellen, damit Volltextsuche und PDF-Umwandlung realistisch getestet werden. Es sind aber **keine echten Doka-Inhalte**.

Als Produkte und Produktgruppen dienen öffentlich bekannte Doka-Produkte. **Beispiele** (der Auftraggeber prüft und ergänzt sie):

| Produktgruppe | Produkte (Beispiele) |
|---|---|
| Wandschalung | Framax Xlife, Frami Xlife |
| Deckenschalung | Dokaflex, Dokadek 30 |
| Traggerüste | Staxo 100 |
| Kletterschalung | Xclimb 60 |
| Schalungsträger | Doka-Träger H20 |

Arbeitsplätze in Niederlassungen, ebenfalls als **Beispiele** und noch zu bestätigen:

- Wareneingang
- Reinigung
- Sanierung Rahmenschalung
- Plattentausch
- Schweißplatz
- Lackierung
- Kommissionierung und Versand

Die Beispieldaten müssen leicht durch echte Dokumente ersetzbar sein. Dafür werden der Ordner und die Metadaten-Datei umgestellt (siehe 2.1).

## 10. Offene Punkte (vom Auftraggeber nachzureichen)

1. Struktur und Anzahl von Arbeitsplätzen, Produktgruppen und Produkten, und ob es eine Hierarchie Produktgruppe → Produkt gibt.
2. Genaue Namen der Metadatenfelder in SharePoint und wie dort „Hauptversion“ erkennbar ist. Ein Beispiel-Export der Bibliothek wird nachgereicht.
3. Doka-Farbwerte, Schrift und Logo.
4. Zielumgebung für den späteren Betrieb.
5. Bereinigung der Kategorien. Einige Einträge sind keine Dokumentarten: „Niederlassung“ und „Ausstattung“ sind eher eigene Filter, „Videos“ ist ein Medientyp. Bis zur Entscheidung werden alle 17 Kategorien übernommen.
6. Endgültiger App-Name.
7. Liste der externen Links (Bezeichnung und URL).

## 11. Abnahmekriterien Prototyp

- [ ] App startet lokal und läuft im Browser auf PC, Tablet und Smartphone.
- [ ] Mehrere Filter lassen sich kombinieren, und die Trefferliste aktualisiert sich sofort.
- [ ] Die Suche findet Dokumente über Titel und Metadaten. Volltext ist umgesetzt oder begründet zurückgestellt.
- [ ] Dokumente werden als PDF im Browser angezeigt, lassen sich herunterladen und drucken.
- [ ] Neue oder geänderte Word-Dateien im Dokumentenordner erscheinen automatisch als aktuelles PDF.
- [ ] Nur Hauptversionen sind sichtbar, Entwürfe nicht.
- [ ] Sprachfassungen sind gruppiert und umschaltbar, und der Fallback funktioniert.
- [ ] Die Oberfläche ist auf Deutsch und Englisch umschaltbar.
- [ ] Favoriten und „zuletzt angesehen“ funktionieren.
- [ ] Videos lassen sich direkt in der App abspielen.
- [ ] Jedes Dokument hat einen festen Link, der nach einer neuen Version oder Umbenennung weiter funktioniert.
- [ ] Externe Link-Buttons sind ohne Codeänderung konfigurierbar.
- [ ] Metadaten werden aus einem SharePoint-Export (Excel/CSV) eingelesen.
- [ ] Echte Dokumente lassen sich über einen konfigurierbaren Pfad einbinden und sind von Git ausgeschlossen. Kein Dokumentinhalt verlässt den Rechner.
- [ ] Es gibt eine kurze README mit Start, Konfiguration und dem Austausch der Beispieldaten.

## Änderungen an diesem Dokument

| Datum | Änderung |
|---|---|
| 13.12.2026 | Erste Fassung übernommen. Umsetzungsstand der Abnahmekriterien siehe [architecture.md](architecture.md), Abschnitt 8. |
