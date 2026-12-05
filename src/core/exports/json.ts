/** JSON (tableau d'objets) et NDJSON (un objet par ligne) en flux, valeurs typées (`jsonValue`). */
import { jsonValue } from "./format";
import { cleanText } from "./sanitize";
import type { CellValue, SheetSpec } from "./types";

const CHUNK = 64 * 1024;

const record = (sheet: SheetSpec, values: readonly CellValue[]) => {
  const out: Record<string, unknown> = {};
  sheet.columns.forEach((column, i) => {
    const value = jsonValue(values[i], column.type);
    out[column.key] = typeof value === "string" ? cleanText(value) : value;
  });
  return out;
};

export async function* writeJson(sheet: SheetSpec, rows: AsyncIterable<readonly CellValue[]>, mode: "json" | "ndjson"): AsyncGenerator<Uint8Array> {
  let buffer = mode === "json" ? "[" : "";
  let first = true;
  for await (const values of rows) {
    const line = JSON.stringify(record(sheet, values));
    buffer += mode === "json" ? `${first ? "\n" : ",\n"}${line}` : `${line}\n`;
    first = false;
    if (buffer.length >= CHUNK) {
      yield Buffer.from(buffer, "utf8");
      buffer = "";
    }
  }
  if (mode === "json") buffer += first ? "]\n" : "\n]\n";
  if (buffer) yield Buffer.from(buffer, "utf8");
}
