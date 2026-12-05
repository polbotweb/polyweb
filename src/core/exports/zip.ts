/**
 * Écrivain ZIP en flux (E2/E4), sans dépendance : `node:zlib` (deflateRaw, crc32 natif Node ≥ 22.2).
 * Entrées compressées (deflate) ou stockées (`mimetype` ODS), descripteur de données après chaque
 * entrée (taille inconnue à l'avance), ZIP64 automatique au-delà de 4 Gio / 65 535 entrées.
 * Mémoire constante : l'entrée est compressée au fil de l'eau.
 */
import { createDeflateRaw, crc32, deflateRawSync } from "node:zlib";
import { Readable } from "node:stream";

interface CentralRecord {
  readonly name: Buffer;
  readonly method: number;
  readonly crc: number;
  readonly compressed: number;
  readonly size: number;
  readonly offset: number;
  readonly time: number;
  readonly date: number;
  readonly descriptor?: boolean;
}

const MAX32 = 0xffffffff;

const dosDateTime = (d: Date) => ({
  time: ((d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2)) & 0xffff,
  date: (((Math.max(d.getFullYear(), 1980) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff,
});

export class ZipWriter {
  private readonly records: CentralRecord[] = [];
  private offset = 0;
  private readonly stamp: { time: number; date: number };

  constructor(date: Date = new Date()) {
    this.stamp = dosDateTime(date);
  }

  private emit(chunk: Uint8Array): Uint8Array {
    this.offset += chunk.length;
    return chunk;
  }

  /** Entrée de petite taille connue d'avance : tailles et CRC dans l'en-tête local, sans descripteur. */
  *known(name: string, bytes: Uint8Array, options: { readonly store?: boolean } = {}): Generator<Uint8Array> {
    const nameBytes = Buffer.from(name, "utf8");
    const method = options.store ? 0 : 8;
    const data = method === 0 ? bytes : deflateRawSync(bytes, { level: 6 });
    const crc = crc32(bytes) >>> 0;
    const offset = this.offset;
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(method === 0 ? 10 : 20, 4);
    header.writeUInt16LE(0x0800, 6);
    header.writeUInt16LE(method, 8);
    header.writeUInt16LE(this.stamp.time, 10);
    header.writeUInt16LE(this.stamp.date, 12);
    header.writeUInt32LE(crc, 14);
    header.writeUInt32LE(data.length, 18);
    header.writeUInt32LE(bytes.length, 22);
    header.writeUInt16LE(nameBytes.length, 26);
    yield this.emit(header);
    yield this.emit(nameBytes);
    yield this.emit(data);
    this.records.push({ name: nameBytes, method, crc, compressed: data.length, size: bytes.length, offset, ...this.stamp, descriptor: false });
  }

  /** Ajoute une entrée dont le contenu arrive en flux. */
  async *entry(name: string, content: AsyncIterable<Uint8Array> | Iterable<Uint8Array>, options: { readonly store?: boolean } = {}): AsyncGenerator<Uint8Array> {
    const nameBytes = Buffer.from(name, "utf8");
    const method = options.store ? 0 : 8;
    const offset = this.offset;
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(45, 4); // version 4.5 (ZIP64 possible)
    header.writeUInt16LE(0x0808, 6); // bit 3 : descripteur ; bit 11 : noms UTF-8
    header.writeUInt16LE(method, 8);
    header.writeUInt16LE(this.stamp.time, 10);
    header.writeUInt16LE(this.stamp.date, 12);
    header.writeUInt16LE(nameBytes.length, 26);
    yield this.emit(header);
    yield this.emit(nameBytes);

    let crc = 0;
    let size = 0;
    let compressed = 0;
    async function* measured(source: AsyncIterable<Uint8Array> | Iterable<Uint8Array>) {
      for await (const chunk of source) {
        crc = crc32(chunk, crc);
        size += chunk.length;
        yield chunk;
      }
    }
    if (method === 0) {
      for await (const chunk of measured(content)) {
        compressed += chunk.length;
        yield this.emit(chunk);
      }
    } else {
      const deflate = Readable.from(measured(content)).pipe(createDeflateRaw({ level: 6 }));
      for await (const chunk of deflate as AsyncIterable<Buffer>) {
        compressed += chunk.length;
        yield this.emit(chunk);
      }
    }
    const zip64 = size >= MAX32 || compressed >= MAX32;
    const descriptor = Buffer.alloc(zip64 ? 24 : 16);
    descriptor.writeUInt32LE(0x08074b50, 0);
    descriptor.writeUInt32LE(crc >>> 0, 4);
    if (zip64) {
      descriptor.writeBigUInt64LE(BigInt(compressed), 8);
      descriptor.writeBigUInt64LE(BigInt(size), 16);
    } else {
      descriptor.writeUInt32LE(compressed, 8);
      descriptor.writeUInt32LE(size, 12);
    }
    yield this.emit(descriptor);
    this.records.push({ name: nameBytes, method, crc: crc >>> 0, compressed, size, offset, ...this.stamp });
  }

  /** Répertoire central + fin d'archive (ZIP64 si nécessaire). */
  *finish(): Generator<Uint8Array> {
    const start = this.offset;
    for (const r of this.records) {
      const needs = r.size >= MAX32 || r.compressed >= MAX32 || r.offset >= MAX32;
      const extra = needs ? Buffer.alloc(4 + 24) : Buffer.alloc(0);
      if (needs) {
        extra.writeUInt16LE(0x0001, 0);
        extra.writeUInt16LE(24, 2);
        extra.writeBigUInt64LE(BigInt(r.size), 4);
        extra.writeBigUInt64LE(BigInt(r.compressed), 12);
        extra.writeBigUInt64LE(BigInt(r.offset), 20);
      }
      const h = Buffer.alloc(46);
      h.writeUInt32LE(0x02014b50, 0);
      h.writeUInt16LE(45, 4);
      h.writeUInt16LE(45, 6);
      h.writeUInt16LE(r.descriptor === false ? 0x0800 : 0x0808, 8);
      h.writeUInt16LE(r.method, 10);
      h.writeUInt16LE(r.time, 12);
      h.writeUInt16LE(r.date, 14);
      h.writeUInt32LE(r.crc, 16);
      h.writeUInt32LE(needs ? MAX32 : r.compressed, 20);
      h.writeUInt32LE(needs ? MAX32 : r.size, 24);
      h.writeUInt16LE(r.name.length, 28);
      h.writeUInt16LE(extra.length, 30);
      h.writeUInt32LE(needs ? MAX32 : r.offset, 42);
      yield this.emit(h);
      yield this.emit(r.name);
      if (extra.length) yield this.emit(extra);
    }
    const size = this.offset - start;
    const count = this.records.length;
    if (count >= 0xffff || start >= MAX32 || size >= MAX32) {
      const z = Buffer.alloc(56);
      const zipEndOffset = this.offset;
      z.writeUInt32LE(0x06064b50, 0);
      z.writeBigUInt64LE(44n, 4);
      z.writeUInt16LE(45, 12);
      z.writeUInt16LE(45, 14);
      z.writeBigUInt64LE(BigInt(count), 24);
      z.writeBigUInt64LE(BigInt(count), 32);
      z.writeBigUInt64LE(BigInt(size), 40);
      z.writeBigUInt64LE(BigInt(start), 48);
      yield this.emit(z);
      const locator = Buffer.alloc(20);
      locator.writeUInt32LE(0x07064b50, 0);
      locator.writeBigUInt64LE(BigInt(zipEndOffset), 8);
      locator.writeUInt32LE(1, 16);
      yield this.emit(locator);
    }
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(Math.min(count, 0xffff), 8);
    end.writeUInt16LE(Math.min(count, 0xffff), 10);
    end.writeUInt32LE(Math.min(size, MAX32), 12);
    end.writeUInt32LE(Math.min(start, MAX32), 16);
    yield this.emit(end);
  }

  get bytesWritten(): number {
    return this.offset;
  }
}

export const textBytes = (text: string): Uint8Array => Buffer.from(text, "utf8");
