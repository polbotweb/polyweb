/**
 * Écrivain XLSX minimal en flux (E4, décision D1 : aucune dépendance) — SpreadsheetML conforme
 * ECMA-376 lu par Excel, LibreOffice, Numbers, Google Sheets :
 * types réels (nombres, dates en numéros de série dans le fuseau de l'org, booléens, montants au
 * format monétaire de leur devise, pourcentages), en-tête en gras figé, filtre automatique,
 * largeurs, feuille de droite à gauche en arabe, découpage automatique en feuilles au-delà de
 * 1 048 576 lignes. Textes en `inlineStr` : **jamais** de `<f>` (structurellement non évaluable).
 * `[Content_Types].xml`, le classeur et les styles sont écrits en fin d'archive (l'ordre des
 * parties est libre en OPC) : le nombre de feuilles et les formats monétaires sont alors connus.
 */
import { formatValue } from "./format";
import { MAX_SHEET_ROWS, columnLetters, columnWidth, decimalOf, escapeXml, peekable, sheetName, shiftDecimal, wallClock } from "./sheet-common";
import { textBytes, ZipWriter } from "./zip";
import { type CellValue, type FormatOptions, type ResolvedColumn, type SheetSpec, isMoney } from "./types";

const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const XML_DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const CHUNK = 64 * 1024;

/** Index des styles `cellXfs` fixes ; les formats monétaires sont ajoutés à la volée (≥ 7). */
const STYLE = { text: 0, header: 1, int: 2, decimal: 3, percent: 4, date: 5, datetime: 6 } as const;

export interface XlsxOptions extends FormatOptions {
  /** Lignes par feuille, en-tête compris (tests : petite valeur). */
  readonly rowsPerSheet?: number;
  readonly title?: string;
}

const serial = (value: CellValue, timeZone: string, withTime: boolean): string | null => {
  const w = wallClock(value, timeZone);
  if (!w) return null;
  const days = Date.UTC(w.y, w.m - 1, w.d) / 86_400_000 + 25_569;
  if (!withTime) return String(days);
  const fraction = (w.h * 3600 + w.mi * 60 + w.s) / 86_400;
  return String(Number((days + fraction).toFixed(8)));
};

class StyleBook {
  private readonly currencies = new Map<string, number>();
  constructor(private readonly dateFormat: FormatOptions["dateFormat"]) {}
  money(currency: string): number {
    const code = currency.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3) || "XXX";
    let index = this.currencies.get(code);
    if (index === undefined) {
      index = 7 + this.currencies.size;
      this.currencies.set(code, index);
    }
    return index;
  }
  xml(): string {
    const dateCode = this.dateFormat === "dmy" ? "dd/mm/yyyy" : this.dateFormat === "mdy" ? "mm/dd/yyyy" : "yyyy-mm-dd";
    const formats = [`<numFmt numFmtId="164" formatCode="${dateCode}"/>`, `<numFmt numFmtId="165" formatCode="${dateCode} hh:mm:ss"/>`];
    const xfs = [
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
      '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>',
      '<xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>',
      '<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>',
      '<xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>',
      '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>',
      '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>',
    ];
    let id = 166;
    for (const code of this.currencies.keys()) {
      formats.push(`<numFmt numFmtId="${id}" formatCode="#,##0.00\\ &quot;${code}&quot;"/>`);
      xfs.push(`<xf numFmtId="${id}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>`);
      id++;
    }
    return `${XML_DECL}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="${formats.length}">${formats.join("")}</numFmts>`
      + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
      + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
      + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
      + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
      + `<cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  }
}

const inline = (ref: string, text: string, style = 0) => `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ""}><is><t xml:space="preserve">${escapeXml(text)}</t></is></c>`;

export const xlsxCell = (value: CellValue, column: ResolvedColumn, ref: string, options: FormatOptions, styles: StyleBook): string => {
  if (value === null || value === undefined || value === "") return "";
  switch (column.type) {
    case "int":
    case "decimal": {
      const raw = decimalOf(value);
      return raw === null ? inline(ref, String(value)) : `<c r="${ref}" s="${column.type === "int" ? STYLE.int : STYLE.decimal}"><v>${raw}</v></c>`;
    }
    case "percent": {
      const raw = decimalOf(value);
      return raw === null ? inline(ref, String(value)) : `<c r="${ref}" s="${STYLE.percent}"><v>${shiftDecimal(raw, -2)}</v></c>`;
    }
    case "money": {
      if (isMoney(value) && /^-?\d+(\.\d+)?$/.test(value.amount)) return `<c r="${ref}" s="${styles.money(value.currency)}"><v>${value.amount}</v></c>`;
      const raw = decimalOf(value);
      return raw === null ? inline(ref, String(value)) : `<c r="${ref}" s="${STYLE.decimal}"><v>${raw}</v></c>`;
    }
    case "date":
    case "datetime": {
      const v = serial(value, options.timeZone, column.type === "datetime");
      return v === null ? "" : `<c r="${ref}" s="${column.type === "date" ? STYLE.date : STYLE.datetime}"><v>${v}</v></c>`;
    }
    case "bool":
      return `<c r="${ref}" t="b"><v>${value === true || value === "true" || value === 1 ? 1 : 0}</v></c>`;
    default:
      return inline(ref, formatValue(value, column.type, options, column.enumLabels));
  }
};

/** Écrit un classeur XLSX complet (flux d'octets) à partir d'un flux de lignes. */
export async function* writeXlsx(sheet: SheetSpec, rows: AsyncIterable<readonly CellValue[]>, options: XlsxOptions, zip: ZipWriter = new ZipWriter()): AsyncGenerator<Uint8Array> {
  const limit = Math.min(Math.max(options.rowsPerSheet ?? MAX_SHEET_ROWS, 2), MAX_SHEET_ROWS);
  const styles = new StyleBook(options.dateFormat);
  const letters = sheet.columns.map((_, i) => columnLetters(i));
  const lastCol = letters[letters.length - 1] ?? "A";
  const withHeader = options.header !== "none";
  const source = peekable(rows);
  const names: string[] = [];
  const rowCounts: number[] = [];
  const cols = `<cols>${sheet.columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${columnWidth(c)}" customWidth="1"/>`).join("")}</cols>`;
  const headerRow = withHeader ? `<row r="1">${sheet.columns.map((c, i) => inline(`${letters[i]}1`, options.header === "keys" ? c.key : c.header, STYLE.header)).join("")}</row>` : "";

  let index = 0;
  do {
    index++;
    names.push(sheetName(sheet.name, index));
    const sheetNumber = index;
    async function* content(): AsyncGenerator<Uint8Array> {
      const view = `<sheetViews><sheetView workbookViewId="0"${sheet.rtl ? ' rightToLeft="1"' : ""}${sheetNumber === 1 ? ' tabSelected="1"' : ""}>${withHeader ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/>' : ""}</sheetView></sheetViews>`;
      let buffer = `${XML_DECL}<worksheet ${NS}>${view}<sheetFormatPr defaultRowHeight="15"/>${cols}<sheetData>${headerRow}`;
      let r = withHeader ? 1 : 0;
      while (r < limit) {
        const next = await source.next();
        if (next.done) break;
        r++;
        let cells = "";
        for (let i = 0; i < sheet.columns.length; i++) cells += xlsxCell(next.value[i], sheet.columns[i]!, `${letters[i]}${r}`, options, styles);
        buffer += `<row r="${r}">${cells}</row>`;
        if (buffer.length >= CHUNK) {
          yield textBytes(buffer);
          buffer = "";
        }
      }
      rowCounts.push(r);
      buffer += `</sheetData>${withHeader ? `<autoFilter ref="A1:${lastCol}${Math.max(r, 1)}"/>` : ""}<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>`;
      yield textBytes(buffer);
    }
    yield* zip.entry(`xl/worksheets/sheet${sheetNumber}.xml`, content());
  } while (!(await source.peek()).done);

  const sheetsXml = names.map((n, i) => `<sheet name="${escapeXml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("");
  const filters = withHeader ? `<definedNames>${names.map((n, i) => `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${escapeXml(n).replace(/'/g, "''")}'!$A$1:$${lastCol}$${Math.max(rowCounts[i] ?? 1, 1)}</definedName>`).join("")}</definedNames>` : "";
  yield* zip.known("xl/workbook.xml", textBytes(`${XML_DECL}<workbook ${NS}><bookViews><workbookView/></bookViews><sheets>${sheetsXml}</sheets>${filters}</workbook>`));
  yield* zip.known("xl/_rels/workbook.xml.rels", textBytes(`${XML_DECL}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${names.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`));
  yield* zip.known("xl/styles.xml", textBytes(styles.xml()));
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  yield* zip.known("docProps/core.xml", textBytes(`${XML_DECL}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${escapeXml(options.title ?? sheet.name)}</dc:title><dc:creator>Polyweb</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created></cp:coreProperties>`));
  yield* zip.known("docProps/app.xml", textBytes(`${XML_DECL}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Polyweb</Application></Properties>`));
  yield* zip.known("_rels/.rels", textBytes(`${XML_DECL}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`));
  const overrides = names.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("");
  yield* zip.known("[Content_Types].xml", textBytes(`${XML_DECL}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${overrides}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`));
  yield* zip.finish();
}
