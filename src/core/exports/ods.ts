/**
 * Écrivain ODS minimal en flux (OpenDocument 1.3, LibreOffice / Collabora / Excel) : mêmes garanties
 * que l'XLSX — valeurs typées (`float`, `currency`, `percentage`, `date`, `boolean`), en-tête en gras
 * figé (settings.xml), plage de filtre, largeurs, sens d'écriture `rl-tb` en arabe, découpage en
 * tables au-delà de 1 048 576 lignes. Textes : cellules `string` (jamais de formule).
 * `mimetype` est la première entrée, stockée sans compression (exigence ODF).
 */
import { formatValue } from "./format";
import { CURRENCIES_WITH_STYLE, MAX_SHEET_ROWS, columnLetters, columnWidth, decimalOf, escapeXml, peekable, sheetName, shiftDecimal, wallClock } from "./sheet-common";
import { textBytes, ZipWriter } from "./zip";
import { type CellValue, type FormatOptions, type ResolvedColumn, type SheetSpec, isMoney } from "./types";

const DECL = '<?xml version="1.0" encoding="UTF-8"?>\n';
const NS = 'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:number="urn:oasis:names:tc:opendocument:xmlns:datastyle:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0" xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0" xmlns:dc="http://purl.org/dc/elements/1.1/" office:version="1.3"';
const CHUNK = 64 * 1024;

export interface OdsOptions extends FormatOptions {
  readonly rowsPerSheet?: number;
  readonly title?: string;
}

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

const dateParts = (format: FormatOptions["dateFormat"], withTime: boolean) => {
  const y = '<number:year number:style="long"/>';
  const m = '<number:month number:style="long"/>';
  const d = '<number:day number:style="long"/>';
  const date = format === "dmy" ? `${d}<number:text>/</number:text>${m}<number:text>/</number:text>${y}` : format === "mdy" ? `${m}<number:text>/</number:text>${d}<number:text>/</number:text>${y}` : `${y}<number:text>-</number:text>${m}<number:text>-</number:text>${d}`;
  return withTime ? `${date}<number:text> </number:text><number:hours number:style="long"/><number:text>:</number:text><number:minutes number:style="long"/><number:text>:</number:text><number:seconds number:style="long"/>` : date;
};

const automaticStyles = (columns: readonly ResolvedColumn[], options: FormatOptions, rtl: boolean) => {
  const currencies = CURRENCIES_WITH_STYLE.map((code) => `<number:currency-style style:name="NC${code}"><number:number number:decimal-places="2" number:min-decimal-places="2" number:min-integer-digits="1" number:grouping="true"/><number:text> </number:text><number:currency-symbol>${code}</number:currency-symbol></number:currency-style><style:style style:name="cc${code}" style:family="table-cell" style:data-style-name="NC${code}"/>`).join("");
  const widths = columns.map((c, i) => `<style:style style:name="co${i}" style:family="table-column"><style:table-column-properties style:column-width="${(columnWidth(c) * 0.19).toFixed(2)}cm"/></style:style>`).join("");
  return `<office:automatic-styles><style:style style:name="ta1" style:family="table" style:master-page-name="Default"><style:table-properties table:display="true" style:writing-mode="${rtl ? "rl-tb" : "lr-tb"}"/></style:style>${widths}`
    + `<number:date-style style:name="ND">${dateParts(options.dateFormat, false)}</number:date-style><number:date-style style:name="NT">${dateParts(options.dateFormat, true)}</number:date-style>`
    + '<number:number-style style:name="NI"><number:number number:decimal-places="0" number:min-integer-digits="1"/></number:number-style>'
    + '<number:number-style style:name="NDEC"><number:number number:decimal-places="2" number:min-decimal-places="2" number:min-integer-digits="1" number:grouping="true"/></number:number-style>'
    + '<number:percentage-style style:name="NP"><number:number number:decimal-places="2" number:min-decimal-places="2" number:min-integer-digits="1"/><number:text>%</number:text></number:percentage-style>'
    + '<style:style style:name="ch" style:family="table-cell"><style:text-properties fo:font-weight="bold"/></style:style>'
    + '<style:style style:name="cd" style:family="table-cell" style:data-style-name="ND"/><style:style style:name="ct" style:family="table-cell" style:data-style-name="NT"/>'
    + '<style:style style:name="ci" style:family="table-cell" style:data-style-name="NI"/><style:style style:name="cn" style:family="table-cell" style:data-style-name="NDEC"/>'
    + `<style:style style:name="cp" style:family="table-cell" style:data-style-name="NP"/>${currencies}</office:automatic-styles>`;
};

const string = (text: string, style?: string) => `<table:table-cell office:value-type="string"${style ? ` table:style-name="${style}"` : ""}><text:p>${escapeXml(text)}</text:p></table:table-cell>`;
const EMPTY = "<table:table-cell/>";

export const odsCell = (value: CellValue, column: ResolvedColumn, options: FormatOptions): string => {
  if (value === null || value === undefined || value === "") return EMPTY;
  const display = escapeXml(formatValue(value, column.type, { ...options, digits: "latn" }, column.enumLabels));
  switch (column.type) {
    case "int":
    case "decimal": {
      const raw = decimalOf(value);
      return raw === null ? string(String(value)) : `<table:table-cell table:style-name="${column.type === "int" ? "ci" : "cn"}" office:value-type="float" office:value="${raw}"><text:p>${display}</text:p></table:table-cell>`;
    }
    case "percent": {
      const raw = decimalOf(value);
      return raw === null ? string(String(value)) : `<table:table-cell table:style-name="cp" office:value-type="percentage" office:value="${shiftDecimal(raw, -2)}"><text:p>${display}</text:p></table:table-cell>`;
    }
    case "money": {
      if (isMoney(value) && /^-?\d+(\.\d+)?$/.test(value.amount)) {
        const code = value.currency.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
        const style = (CURRENCIES_WITH_STYLE as readonly string[]).includes(code) ? `cc${code}` : "cn";
        return `<table:table-cell table:style-name="${style}" office:value-type="currency" office:currency="${code}" office:value="${value.amount}"><text:p>${display}</text:p></table:table-cell>`;
      }
      const raw = decimalOf(value);
      return raw === null ? string(String(value)) : `<table:table-cell table:style-name="cn" office:value-type="float" office:value="${raw}"><text:p>${display}</text:p></table:table-cell>`;
    }
    case "date":
    case "datetime": {
      const w = wallClock(value, options.timeZone);
      if (!w) return EMPTY;
      const iso = `${pad(w.y, 4)}-${pad(w.m)}-${pad(w.d)}${column.type === "datetime" ? `T${pad(w.h)}:${pad(w.mi)}:${pad(w.s)}` : ""}`;
      return `<table:table-cell table:style-name="${column.type === "date" ? "cd" : "ct"}" office:value-type="date" office:date-value="${iso}"><text:p>${display}</text:p></table:table-cell>`;
    }
    case "bool":
      return `<table:table-cell office:value-type="boolean" office:boolean-value="${value === true || value === "true" || value === 1}"><text:p>${display}</text:p></table:table-cell>`;
    default:
      return string(formatValue(value, column.type, options, column.enumLabels));
  }
};

export async function* writeOds(sheet: SheetSpec, rows: AsyncIterable<readonly CellValue[]>, options: OdsOptions, zip: ZipWriter = new ZipWriter()): AsyncGenerator<Uint8Array> {
  const limit = Math.min(Math.max(options.rowsPerSheet ?? MAX_SHEET_ROWS, 2), MAX_SHEET_ROWS);
  const withHeader = options.header !== "none";
  const lastCol = columnLetters(Math.max(sheet.columns.length - 1, 0));
  const names: string[] = [];
  const counts: number[] = [];
  const source = peekable(rows);
  yield* zip.known("mimetype", textBytes("application/vnd.oasis.opendocument.spreadsheet"), { store: true });

  async function* content(): AsyncGenerator<Uint8Array> {
    let buffer = `${DECL}<office:document-content ${NS}>${automaticStyles(sheet.columns, options, sheet.rtl)}<office:body><office:spreadsheet>`;
    const columnsXml = sheet.columns.map((_, i) => `<table:table-column table:style-name="co${i}"/>`).join("");
    const header = withHeader ? `<table:table-header-rows><table:table-row>${sheet.columns.map((c) => string(options.header === "keys" ? c.key : c.header, "ch")).join("")}</table:table-row></table:table-header-rows>` : "";
    let index = 0;
    do {
      index++;
      const name = sheetName(sheet.name, index);
      names.push(name);
      buffer += `<table:table table:name="${escapeXml(name)}" table:style-name="ta1">${columnsXml}${header}`;
      let r = withHeader ? 1 : 0;
      while (r < limit) {
        const next = await source.next();
        if (next.done) break;
        r++;
        let cells = "";
        for (let i = 0; i < sheet.columns.length; i++) cells += odsCell(next.value[i], sheet.columns[i]!, options);
        buffer += `<table:table-row>${cells}</table:table-row>`;
        if (buffer.length >= CHUNK) {
          yield textBytes(buffer);
          buffer = "";
        }
      }
      counts.push(r);
      buffer += "</table:table>";
    } while (!(await source.peek()).done);
    const ranges = withHeader ? `<table:database-ranges>${names.map((n, i) => `<table:database-range table:name="__Anonymous_Sheet_DB__${i}" table:target-range-address="'${escapeXml(n).replace(/'/g, "''")}'.A1:'${escapeXml(n).replace(/'/g, "''")}'.${lastCol}${Math.max(counts[i] ?? 1, 1)}" table:display-filter-buttons="true"/>`).join("")}</table:database-ranges>` : "";
    buffer += `${ranges}</office:spreadsheet></office:body></office:document-content>`;
    yield textBytes(buffer);
  }
  yield* zip.entry("content.xml", content());
  yield* zip.known("styles.xml", textBytes(`${DECL}<office:document-styles ${NS}><office:master-styles><style:master-page style:name="Default"/></office:master-styles></office:document-styles>`));
  yield* zip.known("meta.xml", textBytes(`${DECL}<office:document-meta ${NS}><office:meta><meta:generator>Polyweb</meta:generator><dc:title>${escapeXml(options.title ?? sheet.name)}</dc:title></office:meta></office:document-meta>`));
  const freeze = withHeader
    ? names.map((n) => `<config:config-item-map-entry config:name="${escapeXml(n)}"><config:config-item config:name="VerticalSplitMode" config:type="short">2</config:config-item><config:config-item config:name="VerticalSplitPosition" config:type="int">1</config:config-item><config:config-item config:name="ActiveSplitRange" config:type="short">2</config:config-item><config:config-item config:name="PositionBottom" config:type="int">1</config:config-item></config:config-item-map-entry>`).join("")
    : "";
  yield* zip.known("settings.xml", textBytes(`${DECL}<office:document-settings ${NS}><office:settings><config:config-item-set config:name="ooo:view-settings"><config:config-item-map-indexed config:name="Views"><config:config-item-map-entry><config:config-item config:name="ViewId" config:type="string">view1</config:config-item><config:config-item-map-named config:name="Tables">${freeze}</config:config-item-map-named></config:config-item-map-entry></config:config-item-map-indexed></config:config-item-set></office:settings></office:document-settings>`));
  yield* zip.known("META-INF/manifest.xml", textBytes(`${DECL}<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.3"><manifest:file-entry manifest:full-path="/" manifest:version="1.3" manifest:media-type="application/vnd.oasis.opendocument.spreadsheet"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/><manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/><manifest:file-entry manifest:full-path="meta.xml" manifest:media-type="text/xml"/><manifest:file-entry manifest:full-path="settings.xml" manifest:media-type="text/xml"/></manifest:manifest>`));
  yield* zip.finish();
}
