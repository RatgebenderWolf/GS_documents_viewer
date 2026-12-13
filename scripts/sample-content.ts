// Textbausteine für die Beispieldokumente. KEINE echten Doka-Inhalte –
// nur realistisch klingende Platzhalter, damit Suche und PDF-Umwandlung
// sinnvoll getestet werden können.

export type Lang = 'de' | 'en' | 'fr' | 'cs' | 'pl';

export interface LangText {
  purpose: string;
  safety: string;
  tools: string;
  steps: string;
  checks: string;
  techData: string;
  refs: string;
  page: string;
  version: string;
  validFrom: string;
  docNo: string;
  toolCols: [string, string, string];
  checkCols: [string, string, string];
  techCols: [string, string];
  intro: (title: string, products: string[], workplaces: string[]) => string;
  safetyItems: string[];
  toolRows: [string, string, string][];
  checkRows: (product: string) => [string, string, string][];
  genericSteps: string[];
  refItems: string[];
  sampleNote: string;
}

export const TEXT: Record<Lang, LangText> = {
  de: {
    purpose: 'Zweck und Geltungsbereich',
    safety: 'Sicherheitshinweise',
    tools: 'Benötigte Hilfsmittel',
    steps: 'Arbeitsschritte',
    checks: 'Prüfkriterien',
    techData: 'Technische Daten',
    refs: 'Mitgeltende Unterlagen',
    page: 'Seite',
    version: 'Version',
    validFrom: 'Gültig ab',
    docNo: 'Dok.-Nr.',
    toolCols: ['Hilfsmittel', 'Menge', 'Hinweis'],
    checkCols: ['Prüfmerkmal', 'Sollwert', 'Maßnahme bei Abweichung'],
    techCols: ['Merkmal', 'Wert'],
    intro: (title, products, workplaces) =>
      `Diese Anweisung „${title}“ gilt für ${products.length ? products.join(', ') : 'alle Schalungsprodukte'}` +
      (workplaces.length ? ` am Arbeitsplatz ${workplaces.join(' bzw. ')}` : '') +
      '. Sie beschreibt verbindlich die Arbeitsschritte, die Prüfkriterien und die geforderte Qualität. ' +
      'Abweichungen sind mit der Niederlassungsleitung abzustimmen und zu dokumentieren.',
    safetyItems: [
      'Persönliche Schutzausrüstung tragen: Sicherheitsschuhe S3, Schutzhandschuhe, Schutzbrille.',
      'Lasten nur mit geprüften Anschlagmitteln und zugelassenem Hebezeug bewegen.',
      'Nicht unter schwebenden Lasten aufhalten.',
      'Arbeitsbereich vor Beginn freiräumen und Stolperstellen beseitigen.',
      'Beschädigte Teile sofort kennzeichnen und aussortieren.',
    ],
    toolRows: [
      ['Hochdruckreiniger (max. 150 bar)', '1', 'Düsenabstand mind. 30 cm'],
      ['Schlagschrauber mit Nuss SW 24', '1', 'Drehmoment prüfen'],
      ['Prüflehre Rahmenprofil', '1', 'jährlich kalibrieren'],
      ['Kennzeichnungsband rot/weiß', 'nach Bedarf', 'für Ausschussteile'],
    ],
    checkRows: (p) => [
      [`Rahmen ${p}: Verformung`, '≤ 2 mm auf 1 m', 'Richten oder aussortieren'],
      ['Schalhaut: Beschädigung', 'keine Löcher > 10 mm', 'Plattentausch'],
      ['Beschichtung', 'geschlossen, keine Korrosion', 'Nachlackieren'],
      ['Verbindungsmittel', 'vollständig, gängig', 'Ersetzen'],
    ],
    genericSteps: [
      'Auftrag und Stückliste prüfen, Material bereitstellen.',
      'Teile einer Sichtprüfung unterziehen und offensichtliche Schäden kennzeichnen.',
      'Arbeitsschritte gemäß Abschnitt Prüfkriterien durchführen.',
      'Ergebnis im Prüfprotokoll dokumentieren.',
      'Teile sortenrein stapeln und für den nächsten Prozessschritt freigeben.',
    ],
    refItems: ['Betriebsanweisung Hebezeuge', 'Prüfprotokoll Rahmenschalung', 'Gefährdungsbeurteilung Halle'],
    sampleNote: 'Beispieldokument für den Prototyp – keine echten Doka-Inhalte.',
  },
  en: {
    purpose: 'Purpose and scope',
    safety: 'Safety instructions',
    tools: 'Required equipment',
    steps: 'Work steps',
    checks: 'Inspection criteria',
    techData: 'Technical data',
    refs: 'Related documents',
    page: 'Page',
    version: 'Version',
    validFrom: 'Valid from',
    docNo: 'Doc. no.',
    toolCols: ['Equipment', 'Quantity', 'Note'],
    checkCols: ['Characteristic', 'Target value', 'Action if deviating'],
    techCols: ['Characteristic', 'Value'],
    intro: (title, products, workplaces) =>
      `This instruction "${title}" applies to ${products.length ? products.join(', ') : 'all formwork products'}` +
      (workplaces.length ? ` at the ${workplaces.join(' / ')} workstation` : '') +
      '. It defines the mandatory work steps, inspection criteria and required quality. ' +
      'Any deviation must be agreed with branch management and documented.',
    safetyItems: [
      'Wear personal protective equipment: S3 safety shoes, protective gloves, safety goggles.',
      'Move loads only with inspected lifting accessories and approved lifting gear.',
      'Never stand under suspended loads.',
      'Clear the work area before starting and remove tripping hazards.',
      'Mark damaged parts immediately and sort them out.',
    ],
    toolRows: [
      ['High-pressure cleaner (max. 150 bar)', '1', 'Nozzle distance at least 30 cm'],
      ['Impact wrench with socket AF 24', '1', 'Check torque'],
      ['Frame profile gauge', '1', 'Calibrate annually'],
      ['Marking tape red/white', 'as required', 'for rejected parts'],
    ],
    checkRows: (p) => [
      [`${p} frame: deformation`, '≤ 2 mm per 1 m', 'Straighten or reject'],
      ['Form facing: damage', 'no holes > 10 mm', 'Replace sheet'],
      ['Coating', 'intact, no corrosion', 'Repaint'],
      ['Connecting parts', 'complete, moving freely', 'Replace'],
    ],
    genericSteps: [
      'Check the order and parts list, provide the material.',
      'Visually inspect the parts and mark obvious damage.',
      'Carry out the work according to the inspection criteria.',
      'Document the result in the inspection record.',
      'Stack the parts by type and release them for the next process step.',
    ],
    refItems: ['Operating instructions for lifting gear', 'Inspection record framed formwork', 'Risk assessment hall'],
    sampleNote: 'Sample document for the prototype – no real Doka content.',
  },
  fr: {
    purpose: 'Objet et domaine d’application',
    safety: 'Consignes de sécurité',
    tools: 'Équipement nécessaire',
    steps: 'Étapes de travail',
    checks: 'Critères de contrôle',
    techData: 'Caractéristiques techniques',
    refs: 'Documents associés',
    page: 'Page',
    version: 'Version',
    validFrom: 'Valable à partir du',
    docNo: 'N° doc.',
    toolCols: ['Équipement', 'Quantité', 'Remarque'],
    checkCols: ['Caractéristique', 'Valeur cible', 'Mesure en cas d’écart'],
    techCols: ['Caractéristique', 'Valeur'],
    intro: (title, products) =>
      `La présente instruction « ${title} » s’applique à ${products.length ? products.join(', ') : 'tous les produits de coffrage'}. ` +
      'Elle définit les étapes de travail, les critères de contrôle et la qualité exigée.',
    safetyItems: [
      'Porter l’équipement de protection individuelle : chaussures de sécurité S3, gants, lunettes.',
      'Ne jamais stationner sous une charge suspendue.',
      'Marquer immédiatement les pièces endommagées et les trier.',
    ],
    toolRows: [
      ['Nettoyeur haute pression (max. 150 bar)', '1', 'Distance de la buse min. 30 cm'],
      ['Clé à chocs avec douille de 24', '1', 'Vérifier le couple'],
    ],
    checkRows: (p) => [
      [`Cadre ${p} : déformation`, '≤ 2 mm sur 1 m', 'Redresser ou rebuter'],
      ['Contreplaqué : dommages', 'pas de trous > 10 mm', 'Remplacer le panneau'],
      ['Revêtement', 'intact, sans corrosion', 'Repeindre'],
    ],
    genericSteps: [
      'Vérifier la commande et la liste des pièces, préparer le matériel.',
      'Effectuer un contrôle visuel et marquer les dommages visibles.',
      'Réaliser les travaux selon les critères de contrôle.',
      'Consigner le résultat dans le procès-verbal de contrôle.',
      'Empiler les pièces par type et les libérer pour l’étape suivante.',
    ],
    refItems: ['Instructions de service des engins de levage', 'Procès-verbal de contrôle'],
    sampleNote: 'Document d’exemple pour le prototype – aucun contenu Doka réel.',
  },
  cs: {
    purpose: 'Účel a rozsah platnosti',
    safety: 'Bezpečnostní pokyny',
    tools: 'Potřebné pomůcky',
    steps: 'Pracovní postup',
    checks: 'Kontrolní kritéria',
    techData: 'Technické údaje',
    refs: 'Související dokumenty',
    page: 'Strana',
    version: 'Verze',
    validFrom: 'Platné od',
    docNo: 'Č. dok.',
    toolCols: ['Pomůcka', 'Množství', 'Poznámka'],
    checkCols: ['Znak', 'Požadovaná hodnota', 'Opatření při odchylce'],
    techCols: ['Znak', 'Hodnota'],
    intro: (title, products) =>
      `Tento pokyn „${title}“ platí pro ${products.length ? products.join(', ') : 'všechny bednicí výrobky'}. ` +
      'Stanoví závazný pracovní postup, kontrolní kritéria a požadovanou kvalitu.',
    safetyItems: [
      'Používejte osobní ochranné prostředky: bezpečnostní obuv S3, rukavice, ochranné brýle.',
      'Nikdy se nezdržujte pod zavěšeným břemenem.',
      'Poškozené díly ihned označte a vytřiďte.',
    ],
    toolRows: [
      ['Vysokotlaký čistič (max. 150 bar)', '1', 'Vzdálenost trysky min. 30 cm'],
      ['Rázový utahovák s hlavicí 24', '1', 'Zkontrolujte utahovací moment'],
    ],
    checkRows: (p) => [
      [`Rám ${p}: deformace`, '≤ 2 mm na 1 m', 'Vyrovnat nebo vyřadit'],
      ['Bednicí deska: poškození', 'žádné otvory > 10 mm', 'Výměna desky'],
      ['Povrchová úprava', 'neporušená, bez koroze', 'Přelakovat'],
    ],
    genericSteps: [
      'Zkontrolujte zakázku a kusovník, připravte materiál.',
      'Proveďte vizuální kontrolu a označte zjevná poškození.',
      'Proveďte práce podle kontrolních kritérií.',
      'Výsledek zapište do kontrolního protokolu.',
      'Díly uložte podle druhu a uvolněte pro další krok.',
    ],
    refItems: ['Provozní pokyny pro zdvihací zařízení', 'Kontrolní protokol'],
    sampleNote: 'Vzorový dokument pro prototyp – žádný skutečný obsah Doka.',
  },
  pl: {
    purpose: 'Cel i zakres stosowania',
    safety: 'Wskazówki bezpieczeństwa',
    tools: 'Wymagane wyposażenie',
    steps: 'Kroki robocze',
    checks: 'Kryteria kontroli',
    techData: 'Dane techniczne',
    refs: 'Dokumenty powiązane',
    page: 'Strona',
    version: 'Wersja',
    validFrom: 'Obowiązuje od',
    docNo: 'Nr dok.',
    toolCols: ['Wyposażenie', 'Ilość', 'Uwaga'],
    checkCols: ['Cecha', 'Wartość zadana', 'Działanie przy odchyleniu'],
    techCols: ['Cecha', 'Wartość'],
    intro: (title, products) =>
      `Niniejsza instrukcja „${title}” dotyczy ${products.length ? products.join(', ') : 'wszystkich produktów szalunkowych'}. ` +
      'Określa obowiązujące kroki robocze, kryteria kontroli i wymaganą jakość.',
    safetyItems: [
      'Stosować środki ochrony indywidualnej: obuwie ochronne S3, rękawice, okulary ochronne.',
      'Nigdy nie przebywać pod zawieszonym ładunkiem.',
      'Uszkodzone części natychmiast oznaczyć i odłożyć.',
    ],
    toolRows: [
      ['Myjka wysokociśnieniowa (maks. 150 bar)', '1', 'Odległość dyszy min. 30 cm'],
      ['Klucz udarowy z nasadką 24', '1', 'Sprawdzić moment dokręcenia'],
    ],
    checkRows: (p) => [
      [`Rama ${p}: odkształcenie`, '≤ 2 mm na 1 m', 'Wyprostować lub odrzucić'],
      ['Sklejka: uszkodzenia', 'brak otworów > 10 mm', 'Wymiana płyty'],
      ['Powłoka', 'nienaruszona, bez korozji', 'Ponownie polakierować'],
    ],
    genericSteps: [
      'Sprawdzić zlecenie i listę części, przygotować materiał.',
      'Przeprowadzić kontrolę wzrokową i oznaczyć widoczne uszkodzenia.',
      'Wykonać prace zgodnie z kryteriami kontroli.',
      'Wynik zapisać w protokole kontroli.',
      'Ułożyć części według rodzaju i zwolnić do następnego etapu.',
    ],
    refItems: ['Instrukcja obsługi urządzeń dźwigowych', 'Protokół kontroli'],
    sampleNote: 'Dokument przykładowy dla prototypu – brak rzeczywistych treści Doka.',
  },
};

/** Kategoriespezifische Arbeitsschritte (DE/EN). Andere Sprachen nutzen genericSteps. */
export const CATEGORY_STEPS: Record<string, { de: string[]; en: string[] }> = {
  Sanierungsanleitung: {
    de: [
      'Element liegend auf den Sanierungsbock legen, Schalhaut nach oben.',
      'Betonreste mit dem Spachtel entfernen, Rahmenprofil mit Hochdruckreiniger säubern.',
      'Rahmen mit der Prüflehre auf Verformung prüfen; Werte im Protokoll eintragen.',
      'Beschädigte Profile richten; Risse in Schweißnähten an den Schweißplatz geben.',
      'Kanten der Schalhaut mit Kantenschutzlack versiegeln, Ablüftzeit 20 Minuten.',
      'Element kennzeichnen (Sanierungsdatum) und auf den Stapel „saniert“ legen.',
    ],
    en: [
      'Place the panel horizontally on the repair trestle with the form facing up.',
      'Remove concrete residue with a scraper; clean the frame profile with the high-pressure cleaner.',
      'Check the frame for deformation using the gauge; enter the values in the record.',
      'Straighten damaged profiles; send cracked welds to the welding station.',
      'Seal the form-facing edges with edge-protection paint, flash-off time 20 minutes.',
      'Mark the panel (repair date) and place it on the "repaired" stack.',
    ],
  },
  Inspektionsanleitung: {
    de: [
      'Rücklieferung mit Lieferschein abgleichen und Positionen zählen.',
      'Jedes Teil auf Vollständigkeit, Verformung und Verschmutzung prüfen.',
      'Zustand nach Klassen A (einsatzbereit), B (Reinigung), C (Sanierung), D (Schrott) einstufen.',
      'Klasse C und D mit Kennzeichnungsband markieren und fotografieren.',
      'Einstufung im System buchen und Teile dem Folgearbeitsplatz zuführen.',
    ],
    en: [
      'Compare the return delivery with the delivery note and count the items.',
      'Check each part for completeness, deformation and contamination.',
      'Classify the condition as A (ready for use), B (cleaning), C (repair), D (scrap).',
      'Mark class C and D parts with marking tape and take photos.',
      'Book the classification in the system and move the parts to the next workstation.',
    ],
  },
  Verpackungsanleitung: {
    de: [
      'Palette bzw. Stapelpalette auf Beschädigung prüfen.',
      'Teile gemäß Packschema lagenweise stapeln, schwere Teile nach unten.',
      'Je Lage Kantenschutz einlegen und mit Umreifungsband (2 × längs, 2 × quer) sichern.',
      'Packstück mit Etikett (Artikelnummer, Menge, Gewicht) kennzeichnen.',
      'Gewicht prüfen: maximal 1.500 kg je Packstück.',
    ],
    en: [
      'Check the pallet or stacking pallet for damage.',
      'Stack the parts in layers according to the packing scheme, heavy parts at the bottom.',
      'Insert edge protection on each layer and secure with strapping (2 × lengthwise, 2 × crosswise).',
      'Label the package (item number, quantity, weight).',
      'Check the weight: max. 1,500 kg per package.',
    ],
  },
  'Qualitätscheck Yard': {
    de: [
      'Lagerfläche einmal pro Woche begehen.',
      'Stapelhöhe prüfen: maximal 6 Paletten bzw. 2,5 m.',
      'Beschriftung der Lagerplätze mit dem Bestand abgleichen.',
      'Witterungsschäden (stehendes Wasser, Rost) notieren.',
      'Ergebnis in die Checkliste Yard eintragen und Maßnahmen festlegen.',
    ],
    en: [
      'Walk the storage yard once a week.',
      'Check stacking height: max. 6 pallets or 2.5 m.',
      'Compare the storage location labels with the stock.',
      'Note weather damage (standing water, rust).',
      'Enter the result in the yard checklist and define actions.',
    ],
  },
  Sicherheitsunterweisung: {
    de: [
      'Unterweisung vor Arbeitsaufnahme und danach mindestens jährlich durchführen.',
      'Gefährdungen am Arbeitsplatz erläutern und vorführen.',
      'Not-Aus-Einrichtungen, Fluchtwege und Sammelplatz zeigen.',
      'Verständnis durch Rückfragen prüfen.',
      'Teilnahme mit Unterschrift dokumentieren.',
    ],
    en: [
      'Give the briefing before starting work and at least annually afterwards.',
      'Explain and demonstrate the hazards at the workstation.',
      'Show emergency stop devices, escape routes and the assembly point.',
      'Check understanding by asking questions.',
      'Document attendance with signatures.',
    ],
  },
  Betriebsanleitung: {
    de: [
      'Anlage über den Hauptschalter einschalten, Kontrollleuchte prüfen.',
      'Schutzeinrichtungen auf Funktion prüfen.',
      'Programm am Bedienfeld wählen und mit „Start“ bestätigen.',
      'Bei Störung: Not-Aus betätigen, Störungsmeldung ablesen, Vorgesetzten informieren.',
      'Nach Schichtende Anlage ausschalten und Arbeitsbereich reinigen.',
    ],
    en: [
      'Switch on the system at the main switch and check the indicator light.',
      'Check the safety devices for proper function.',
      'Select the program on the control panel and confirm with "Start".',
      'In case of malfunction: press emergency stop, read the fault message, inform the supervisor.',
      'At the end of the shift switch off the system and clean the work area.',
    ],
  },
  Montageanleitung: {
    de: [
      'Teile laut Stückliste bereitlegen.',
      'Grundelement ausrichten und gegen Umkippen sichern.',
      'Verbindungsmittel einsetzen und mit dem vorgegebenen Drehmoment anziehen.',
      'Maßhaltigkeit mit Maßband und Wasserwaage prüfen.',
      'Montage im Protokoll abzeichnen.',
    ],
    en: [
      'Lay out the parts according to the parts list.',
      'Align the base element and secure it against tipping.',
      'Insert the connecting parts and tighten them to the specified torque.',
      'Check dimensional accuracy with tape measure and spirit level.',
      'Sign off the assembly in the record.',
    ],
  },
  Umbauanleitung: {
    de: [
      'Ausgangszustand dokumentieren (Foto).',
      'Nicht benötigte Anbauteile demontieren und einlagern.',
      'Neue Anbauteile gemäß Zeichnung montieren.',
      'Funktion prüfen und neues Typenschild anbringen.',
    ],
    en: [
      'Document the initial state (photo).',
      'Remove attachments that are no longer needed and put them into storage.',
      'Fit the new attachments according to the drawing.',
      'Check the function and attach the new type plate.',
    ],
  },
  Auslieferung: {
    de: [
      'Kommissionierliste mit Auftrag abgleichen.',
      'Packstücke auf Vollständigkeit und Ladungssicherung prüfen.',
      'Fahrzeug beladen, Achslasten beachten.',
      'Lieferschein vom Fahrer gegenzeichnen lassen.',
    ],
    en: [
      'Compare the picking list with the order.',
      'Check the packages for completeness and load securing.',
      'Load the vehicle, observe axle loads.',
      'Have the driver countersign the delivery note.',
    ],
  },
  Qualitätsstandard: {
    de: [
      'Teil nach der Reinigung auf Restverschmutzung prüfen.',
      'Zulässig: geringe Verfärbung; nicht zulässig: anhaftender Beton > 2 mm.',
      'Kennzeichnung muss lesbar sein, sonst neu kennzeichnen.',
      'Teile, die den Standard nicht erfüllen, zurück in die Reinigung geben.',
    ],
    en: [
      'Check the part for residual dirt after cleaning.',
      'Acceptable: slight discolouration; not acceptable: adhering concrete > 2 mm.',
      'Markings must be legible, otherwise re-mark.',
      'Return parts that do not meet the standard to cleaning.',
    ],
  },
};

export const TECH_DATA: Record<string, [string, string][]> = {
  'Framax Xlife': [['Rahmenhöhe / frame height', '2,70 m / 3,30 m'], ['Rahmenprofil / frame profile', 'Stahl, pulverbeschichtet (Beispiel)'], ['Zul. Frischbetondruck / perm. fresh-concrete pressure', '80 kN/m² (Beispielwert)'], ['Gewicht / weight', 'ca. 40 kg/m² (Beispielwert)']],
  'Dokadek 30': [['Feldgröße / panel size', '2,44 × 1,22 m (Beispiel)'], ['Deckenstärke / slab thickness', 'bis 30 cm (Beispielwert)'], ['Gewicht / weight', 'ca. 16 kg/m² (Beispielwert)']],
  'Doka-Träger H20': [['Höhe / height', '20 cm'], ['Längen / lengths', '1,80 – 5,90 m (Beispiel)'], ['Gewicht / weight', 'ca. 5 kg/m (Beispielwert)']],
};
