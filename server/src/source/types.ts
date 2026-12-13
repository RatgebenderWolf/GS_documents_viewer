/**
 * Datenquelle – austauschbar gekapselt.
 *
 * Der Prototyp nutzt LocalFolderSource (lokaler Ordner + SharePoint-Export).
 * Eine spätere SharePointGraphSource implementiert dieselbe Schnittstelle;
 * Katalog, Suche, API und Oberfläche bleiben unverändert.
 */

export const DOCUMENT_EXTENSIONS = ['.docx', '.doc', '.docm', '.odt', '.rtf', '.pdf'];
export const VIDEO_EXTENSIONS = ['.mp4', '.m4v', '.webm', '.mov', '.avi', '.wmv', '.mkv'];

export interface SourceItem {
  /** Stabile Kennung der Datei innerhalb der Quelle (z. B. relativer Pfad). */
  ref: string;
  fileName: string;
  extension: string; // klein, mit Punkt
  size: number;
  modifiedMs: number;
  /**
   * Werte je App-Feld (Schlüssel aus `mapping` der Konfiguration), bereits aus
   * Export und Dokumenteigenschaften zusammengeführt (Export hat Vorrang).
   */
  fields: Record<string, string>;
  hasMetadataRow: boolean;
}

export interface SourceSnapshot {
  items: SourceItem[];
  /** Zeilen im Export, zu denen keine Datei gefunden wurde. */
  rowsWithoutFile: { docId?: string; file: string }[];
  /** Dateien ohne Zeile im Export und ohne verwertbare Dokumenteigenschaften. */
  filesWithoutMetadata: string[];
}

export interface DocumentSource {
  readonly name: string;
  /** Liest den aktuellen Bestand (Dateiliste + Metadaten). */
  load(): Promise<SourceSnapshot>;
  /**
   * Liefert einen lokalen Pfad zur Datei. Bei einer entfernten Quelle wird
   * die Datei vorher in den Cache geladen.
   */
  localPath(item: SourceItem): Promise<string>;
  /** Meldet Änderungen am Bestand. Gibt eine Abmeldefunktion zurück. */
  watch(onChange: () => void): () => void;
}
