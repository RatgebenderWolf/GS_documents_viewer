import fs from 'node:fs/promises';
import JSZip from 'jszip';

const decode = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&');

/**
 * Liest Dokumenteigenschaften einer Office-Open-XML-Datei (.docx/.docm).
 * Schlüssel sind klein geschrieben: Standard (title, subject, keywords,
 * creator, description, category, ...) und benutzerdefinierte Eigenschaften.
 */
export async function readDocProperties(file: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(await fs.readFile(file));
  } catch {
    return out;
  }
  const core = await zip.file('docProps/core.xml')?.async('string');
  if (core) {
    for (const m of core.matchAll(/<(?:dc|cp|dcterms):(\w+)[^>]*>([^<]*)<\/(?:dc|cp|dcterms):\1>/g)) {
      const v = decode(m[2]).trim();
      if (v) out[m[1].toLowerCase()] = v;
    }
  }
  const custom = await zip.file('docProps/custom.xml')?.async('string');
  if (custom) {
    for (const m of custom.matchAll(/<property [^>]*name="([^"]+)"[^>]*>([\s\S]*?)<\/property>/g)) {
      const v = decode(m[2].replace(/<[^>]+>/g, '')).trim();
      if (v) out[decode(m[1]).toLowerCase()] = v;
    }
  }
  return out;
}

/** Reiner Text aus einer .docx (Hauptteil, Kopf- und Fußzeilen) für die Volltextsuche. */
export async function extractDocxText(file: string): Promise<string> {
  const zip = await JSZip.loadAsync(await fs.readFile(file));
  const parts = Object.keys(zip.files)
    .filter((n) => /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/.test(n))
    .sort((a, b) => (a === 'word/document.xml' ? -1 : b === 'word/document.xml' ? 1 : a.localeCompare(b)));
  const texts: string[] = [];
  for (const name of parts) {
    const xml = await zip.file(name)!.async('string');
    const lines: string[] = [];
    let line = '';
    const token = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br[^>]*\/>|<\/w:p>|<\/w:tc>/g;
    for (const m of xml.matchAll(token)) {
      if (m[1] !== undefined) line += decode(m[1]);
      else if (m[0] === '<w:tab/>' || m[0] === '</w:tc>') line += ' ';
      else {
        if (line.trim()) lines.push(line.trim().replace(/\s+/g, ' '));
        line = '';
      }
    }
    if (line.trim()) lines.push(line.trim());
    texts.push(lines.join('\n'));
  }
  return texts.join('\n\n');
}
