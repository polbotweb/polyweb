/**
 * Encodages CSV (E3) : UTF-8 avec BOM (défaut Excel), UTF-8, Windows-1252, ISO-8859-15, UTF-16 LE.
 * Tables 1252 / 8859-15 écrites à la main (aucune dépendance) ; caractère non représentable :
 * `?` (mode `replace`) ou échec explicite (`fail`).
 */
import { Data } from "effect";
import type { CsvEncoding } from "./types";

export class UnrepresentableCharacterError extends Data.TaggedError("UnrepresentableCharacterError")<{ readonly encoding: CsvEncoding; readonly character: string }> {
  override get message() {
    return `Caractère « ${this.character} » non représentable en ${this.encoding}`;
  }
}

/** Windows-1252 : 0x80–0x9F (les autres octets 0xA0–0xFF = Latin-1). Indéfinis : 81, 8D, 8F, 90, 9D. */
const CP1252_HIGH: Readonly<Record<number, number>> = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a,
  0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
  0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f,
};
/** ISO-8859-15 : Latin-1 sauf 8 positions. */
const ISO15_REPLACED: Readonly<Record<number, number>> = { 0x20ac: 0xa4, 0x0160: 0xa6, 0x0161: 0xa8, 0x017d: 0xb4, 0x017e: 0xb8, 0x0152: 0xbc, 0x0153: 0xbd, 0x0178: 0xbe };
const ISO15_FREED = new Set([0xa4, 0xa6, 0xa8, 0xb4, 0xb8, 0xbc, 0xbd, 0xbe]);

const singleByte = (text: string, encoding: "windows1252" | "iso885915", onMissing: "replace" | "fail"): Uint8Array => {
  const out = new Uint8Array(text.length);
  let n = 0;
  for (const char of text) {
    const code = char.codePointAt(0)!;
    let byte: number | undefined;
    if (code < 0x80) byte = code;
    else if (encoding === "windows1252") byte = CP1252_HIGH[code] ?? (code >= 0xa0 && code <= 0xff ? code : undefined);
    else byte = ISO15_REPLACED[code] ?? (code >= 0xa0 && code <= 0xff && !ISO15_FREED.has(code) ? code : undefined);
    if (byte === undefined) {
      if (onMissing === "fail") throw new UnrepresentableCharacterError({ encoding, character: char });
      byte = 0x3f;
    }
    out[n++] = byte;
  }
  return out.subarray(0, n);
};

export const encodeText = (text: string, encoding: CsvEncoding, onMissing: "replace" | "fail" = "replace"): Uint8Array => {
  switch (encoding) {
    case "utf8":
    case "utf8bom":
      return Buffer.from(text, "utf8");
    case "utf16le":
      return Buffer.from(text, "utf16le");
    default:
      return singleByte(text, encoding, onMissing);
  }
};

/** Marque d'ordre des octets à écrire en tête de fichier. */
export const byteOrderMark = (encoding: CsvEncoding): Uint8Array =>
  encoding === "utf8bom" ? Uint8Array.of(0xef, 0xbb, 0xbf) : encoding === "utf16le" ? Uint8Array.of(0xff, 0xfe) : new Uint8Array(0);

/** Décodage (imports) : détecte BOM UTF-8 / UTF-16 LE, sinon l'encodage indiqué. */
export const decodeBytes = (bytes: Uint8Array, encoding: CsvEncoding | "auto" = "auto"): string => {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return new TextDecoder("utf-8").decode(bytes.subarray(3));
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  if (encoding === "utf16le") return new TextDecoder("utf-16le").decode(bytes);
  if (encoding === "windows1252") return new TextDecoder("windows-1252").decode(bytes);
  if (encoding === "iso885915") return new TextDecoder("iso-8859-15").decode(bytes);
  if (encoding === "auto") {
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return new TextDecoder("windows-1252").decode(bytes);
    }
  }
  return new TextDecoder("utf-8").decode(bytes);
};
