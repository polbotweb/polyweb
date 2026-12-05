/**
 * Lecteur ZIP minimal (imports XLSX/ODS, E14) : répertoire central, entrées stockées ou deflate,
 * ZIP64 refusé (fichiers d'import bornés). Protections anti « zip bomb » : nombre d'entrées, taille
 * décompressée totale et par entrée, ratio de compression, noms de chemin sûrs, CRC vérifié.
 */
import { crc32, inflateRawSync } from "node:zlib";
import { Data, Effect } from "effect";

export class ZipReadError extends Data.TaggedError("ZipReadError")<{ readonly reason: "format" | "limits" | "crc" | "unsupported"; readonly detail: string }> {
  override get message() {
    return `Archive illisible (${this.reason}) : ${this.detail}`;
  }
}

export interface ZipLimits {
  readonly maxEntries: number;
  readonly maxEntryBytes: number;
  readonly maxTotalBytes: number;
  readonly maxRatio: number;
}
export const DEFAULT_ZIP_LIMITS: ZipLimits = { maxEntries: 2_000, maxEntryBytes: 200 * 1024 * 1024, maxTotalBytes: 400 * 1024 * 1024, maxRatio: 200 };

export interface ZipEntryInfo {
  readonly name: string;
  readonly method: number;
  readonly compressedSize: number;
  readonly size: number;
  readonly crc: number;
  readonly localOffset: number;
}

const fail = (reason: ZipReadError["reason"], detail: string) => new ZipReadError({ reason, detail });

export const listZipEntries = (bytes: Uint8Array, limits: ZipLimits = DEFAULT_ZIP_LIMITS): Effect.Effect<readonly ZipEntryInfo[], ZipReadError> =>
  Effect.suspend(() => {
    const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
      if (buf.readUInt32LE(i) === 0x06054b50) {
        eocd = i;
        break;
      }
    }
    if (eocd < 0) return Effect.fail(fail("format", "fin d'archive introuvable"));
    const count = buf.readUInt16LE(eocd + 10);
    const cdSize = buf.readUInt32LE(eocd + 12);
    const cdOffset = buf.readUInt32LE(eocd + 16);
    if (count === 0xffff || cdOffset === 0xffffffff) return Effect.fail(fail("unsupported", "ZIP64 non accepté à l'import"));
    if (count > limits.maxEntries) return Effect.fail(fail("limits", `trop d'entrées (${count})`));
    if (cdOffset + cdSize > buf.length) return Effect.fail(fail("format", "répertoire central hors limites"));
    const entries: ZipEntryInfo[] = [];
    let p = cdOffset;
    let total = 0;
    for (let n = 0; n < count; n++) {
      if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) return Effect.fail(fail("format", "entrée centrale invalide"));
      const flags = buf.readUInt16LE(p + 8);
      const method = buf.readUInt16LE(p + 10);
      const crc = buf.readUInt32LE(p + 16);
      const compressedSize = buf.readUInt32LE(p + 20);
      const size = buf.readUInt32LE(p + 24);
      const nameLength = buf.readUInt16LE(p + 28);
      const extraLength = buf.readUInt16LE(p + 30);
      const commentLength = buf.readUInt16LE(p + 32);
      const localOffset = buf.readUInt32LE(p + 42);
      const name = buf.subarray(p + 46, p + 46 + nameLength).toString(flags & 0x0800 ? "utf8" : "latin1");
      if (flags & 0x0001) return Effect.fail(fail("unsupported", "archive chiffrée"));
      if (method !== 0 && method !== 8) return Effect.fail(fail("unsupported", `méthode ${method}`));
      if (name.startsWith("/") || name.split(/[\\/]/).includes("..")) return Effect.fail(fail("format", "chemin d'entrée non sûr"));
      if (size > limits.maxEntryBytes) return Effect.fail(fail("limits", `entrée trop volumineuse (${name})`));
      if (compressedSize > 0 && size / compressedSize > limits.maxRatio && size > 1024 * 1024) return Effect.fail(fail("limits", `ratio de compression suspect (${name})`));
      total += size;
      if (total > limits.maxTotalBytes) return Effect.fail(fail("limits", "taille décompressée totale dépassée"));
      entries.push({ name, method, compressedSize, size, crc, localOffset });
      p += 46 + nameLength + extraLength + commentLength;
    }
    return Effect.succeed(entries);
  });

/** Décompresse une entrée (taille et CRC vérifiés : un en-tête mensonger est refusé). */
export const readZipEntry = (bytes: Uint8Array, entry: ZipEntryInfo, limits: ZipLimits = DEFAULT_ZIP_LIMITS): Effect.Effect<Uint8Array, ZipReadError> =>
  Effect.suspend(() => {
    const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const p = entry.localOffset;
    if (p + 30 > buf.length || buf.readUInt32LE(p) !== 0x04034b50) return Effect.fail(fail("format", "en-tête local invalide"));
    const start = p + 30 + buf.readUInt16LE(p + 26) + buf.readUInt16LE(p + 28);
    const raw = buf.subarray(start, start + entry.compressedSize);
    if (raw.length !== entry.compressedSize) return Effect.fail(fail("format", "entrée tronquée"));
    let data: Buffer;
    try {
      data = entry.method === 0 ? Buffer.from(raw) : inflateRawSync(raw, { maxOutputLength: Math.min(entry.size + 1, limits.maxEntryBytes + 1) });
    } catch {
      return Effect.fail(fail("limits", `décompression refusée (${entry.name})`));
    }
    if (data.length !== entry.size) return Effect.fail(fail("format", `taille annoncée incorrecte (${entry.name})`));
    if ((crc32(data) >>> 0) !== entry.crc) return Effect.fail(fail("crc", entry.name));
    return Effect.succeed(data);
  });

export const readZipFile = (bytes: Uint8Array, name: string, limits: ZipLimits = DEFAULT_ZIP_LIMITS) =>
  listZipEntries(bytes, limits).pipe(
    Effect.flatMap((entries) => {
      const entry = entries.find((e) => e.name === name);
      return entry ? readZipEntry(bytes, entry, limits).pipe(Effect.map((data) => data as Uint8Array | null)) : Effect.succeed(null);
    }),
  );
