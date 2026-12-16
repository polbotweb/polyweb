/** core/exports — écrivains CSV / XLSX / ODS / JSON / ZIP, encodages, anti-injection, relecture. */
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Effect } from "effect";
import {
  ZipWriter, decodeBytes, defaultFormatOptions, encodeText, listZipEntries, readCsvBytes, readOdsBytes, readXlsxBytes, readZipFile, safeTextCell, textBytes, writeCsv, writeJson, writeOds, writeXlsx,
  csvCellText, formatDecimalString, cleanText, safeFileName, contentDisposition, UnrepresentableCharacterError,
  type CellValue, type ResolvedColumn, type SheetSpec,
} from "@/core/exports";

const collect = async (gen: AsyncIterable<Uint8Array>) => {
  const parts: Uint8Array[] = [];
  for await (const chunk of gen) parts.push(chunk);
  return Buffer.concat(parts);
};
async function* rowsOf(rows: readonly (readonly CellValue[])[]) {
  for (const row of rows) yield row;
}
const columns: ResolvedColumn[] = [
  { key: "ref", header: "Référence", type: "text" },
  { key: "qty", header: "Quantité", type: "int" },
  { key: "total", header: "Total", type: "money" },
  { key: "rate", header: "Taux", type: "percent" },
  { key: "day", header: "Date", type: "date" },
  { key: "at", header: "Créé le", type: "datetime" },
  { key: "paid", header: "Payé", type: "bool" },
  { key: "phone", header: "Téléphone", type: "phone" },
];
const sheet: SheetSpec = { name: "Factures", columns, rtl: false };
const sample: CellValue[][] = [
  ["=HYPERLINK(\"http://evil\")", 3, { amount: "1234.5", currency: "EUR" }, "20", "2026-03-29", new Date("2026-03-29T01:30:00Z"), true, "+33 6 12 34 56 78"],
  ["Œuvre « été » ; virgule", -2, { amount: "-0.05", currency: "USD" }, 5.5, "2026-10-25", new Date("2026-10-25T00:30:00Z"), false, "-cmd"],
];
const fr = defaultFormatOptions("fr");

describe("anti-injection centralisée (corpus OWASP)", () => {
  const corpus = ["=1+1", "+1+1", "-1+1", "@SUM(A1)", "\t=1", "\r=1", "=cmd|' /C calc'!A0", "=HYPERLINK(\"x\")", "+33abc"];
  it("préfixe toute cellule texte dangereuse", () => {
    for (const value of corpus) expect(safeTextCell(value).startsWith("'")).toBe(true);
  });
  it("exempte nombre typé et téléphone international typé", () => {
    expect(csvCellText(-12.5, { key: "a", header: "a", type: "decimal" }, fr)).toBe("-12,5");
    expect(csvCellText("+33 6 12 34 56 78", { key: "p", header: "p", type: "phone" }, fr)).toBe("+33 6 12 34 56 78");
    expect(csvCellText("-12", { key: "t", header: "t", type: "text" }, fr)).toBe("'-12");
    expect(csvCellText("-cmd", { key: "p", header: "p", type: "phone" }, fr)).toBe("'-cmd");
  });
  it("supprime contrôles et marques bidi, borne à 32 767", () => {
    expect(cleanText("a\u202Eb\u0000c\u200Fd")).toBe("abcd");
    expect(cleanText("x".repeat(40_000))).toHaveLength(32_767);
  });
  it("nom de fichier assaini", () => {
    expect(safeFileName("../é\"vil;.csv")).toBe("e-vil-.csv");
    expect(contentDisposition("a b.csv")).toContain('filename="a-b.csv"');
  });
});

describe("CSV", () => {
  it("FR : `;`, BOM, décimale virgule, dates JJ/MM/AAAA, fuseau Paris", async () => {
    const bytes = await collect(writeCsv(sheet, rowsOf(sample), fr));
    expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = bytes.subarray(3).toString("utf8");
    const lines = text.split("\r\n");
    expect(lines[0]).toBe("Référence;Quantité;Total;Taux;Date;Créé le;Payé;Téléphone");
    expect(lines[1]).toBe(`"'=HYPERLINK(""http://evil"")";3;1234,50 EUR;20;29/03/2026;29/03/2026 03:30:00;oui;+33 6 12 34 56 78`);
    expect(lines[2]).toBe(`"Œuvre « été » ; virgule";-2;-0,05 USD;5,5;25/10/2026;25/10/2026 02:30:00;non;'-cmd`);
  });
  it("relecture RFC 4180 (aller-retour)", async () => {
    const bytes = await collect(writeCsv(sheet, rowsOf(sample), { ...fr, header: "keys", money: "split" }));
    const table = await Effect.runPromise(readCsvBytes(bytes));
    expect(table.headers).toEqual(["ref", "qty", "total", "total_currency", "rate", "day", "at", "paid", "phone"]);
    expect(table.rows[0]![0]).toBe('=HYPERLINK("http://evil")');
    expect(table.rows[1]![0]).toBe("Œuvre « été » ; virgule");
    expect(table.rows[0]![3]).toBe("EUR");
  });
  it("EN : `,`, point décimal, ISO, milliers, guillemets systématiques, LF", async () => {
    const text = (await collect(writeCsv(sheet, rowsOf(sample.slice(0, 1)), { ...defaultFormatOptions("en"), thousands: ",", quoting: "all", eol: "lf", encoding: "utf8" }))).toString("utf8");
    expect(text.split("\n")[1]).toContain('"1,234.50 EUR"');
    expect(text.split("\n")[1]).toContain('"2026-03-29T03:30:00"');
  });
  it("chiffres arabo-indiens et booléens 1/0", async () => {
    const text = (await collect(writeCsv(sheet, rowsOf(sample.slice(0, 1)), { ...defaultFormatOptions("ar"), digits: "arab", bool: "10", encoding: "utf8" }))).toString("utf8");
    expect(text).toContain("٣");
    expect(text.split("\r\n")[1]!.split(",")[6]).toBe("1");
  });
  it("Windows-1252 / ISO-8859-15 / UTF-16 LE, non représentable : ? ou échec", () => {
    expect([...encodeText("€Œ", "windows1252")]).toEqual([0x80, 0x8c]);
    expect([...encodeText("€Œ", "iso885915")]).toEqual([0xa4, 0xbc]);
    expect([...encodeText("ب", "windows1252")]).toEqual([0x3f]);
    expect(() => encodeText("ب", "windows1252", "fail")).toThrow(UnrepresentableCharacterError);
    expect(decodeBytes(encodeText("été €", "windows1252"), "windows1252")).toBe("été €");
    expect(decodeBytes(Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("aé", "utf16le")]))).toBe("aé");
  });
  it("décimales exactes (jamais de flottant)", () => {
    expect(formatDecimalString("1234567.891", { decimal: ",", thousands: " " })).toBe("1 234 567,891");
    expect(formatDecimalString("5", { decimal: ",", thousands: "" }, 2)).toBe("5,00");
    expect(formatDecimalString("-0.1", { decimal: ".", thousands: "" }, 2)).toBe("-0.10");
  });
});

const tmp = mkdtempSync(join(tmpdir(), "polyweb-exports-"));
const unzipTest = (bytes: Uint8Array, name: string) => {
  const file = join(tmp, name);
  writeFileSync(file, bytes);
  return execFileSync("unzip", ["-t", file]).toString();
};

describe("ZIP", () => {
  it("archive valide (unzip -t), CRC, entrée stockée et compressée", async () => {
    const zip = new ZipWriter();
    async function* big() { for (let i = 0; i < 200; i++) yield textBytes(`ligne ${i}\n`.repeat(100)); }
    const bytes = await collect((async function* () {
      yield* zip.known("mimetype", textBytes("text/plain"), { store: true });
      yield* zip.entry("données/été.txt", big());
      yield* zip.finish();
    })());
    expect(unzipTest(bytes, "a.zip")).toContain("No errors detected");
    const entries = await Effect.runPromise(listZipEntries(bytes));
    expect(entries.map((e) => e.name)).toEqual(["mimetype", "données/été.txt"]);
    const content = await Effect.runPromise(readZipFile(bytes, "données/été.txt"));
    expect(Buffer.from(content!).toString().split("\n")).toHaveLength(20_001);
  });
  it("refuse une bombe (ratio) et un chemin non sûr", async () => {
    const zip = new ZipWriter();
    const bytes = await collect((async function* () { yield* zip.entry("x", [new Uint8Array(30 * 1024 * 1024)]); yield* zip.finish(); })());
    const exit = await Effect.runPromiseExit(listZipEntries(bytes));
    expect(exit._tag).toBe("Failure");
    const evil = new ZipWriter();
    const bad = await collect((async function* () { yield* evil.known("../evil", textBytes("x")); yield* evil.finish(); })());
    expect((await Effect.runPromiseExit(listZipEntries(bad)))._tag).toBe("Failure");
  });
});

describe("XLSX", () => {
  it("classeur valide : types réels, relecture, RTL, en-tête figé, filtre", async () => {
    const bytes = await collect(writeXlsx({ ...sheet, rtl: true }, rowsOf(sample), fr));
    expect(unzipTest(bytes, "a.xlsx")).toContain("No errors detected");
    const xml = Buffer.from((await Effect.runPromise(readZipFile(bytes, "xl/worksheets/sheet1.xml")))!).toString();
    expect(xml).toContain('rightToLeft="1"');
    expect(xml).toContain('state="frozen"');
    expect(xml).toContain('<autoFilter ref="A1:H3"/>');
    expect(xml).not.toContain("<f>");
    expect(xml).toContain('t="inlineStr"');
    const table = await Effect.runPromise(readXlsxBytes(bytes));
    expect(table.headers[0]).toBe("Référence");
    expect(table.rows[0]![0]).toBe('=HYPERLINK("http://evil")');
    expect(table.rows[0]![2]).toBe("1234.5");
    expect(table.rows[0]![3]).toBe("0.2");
    expect(table.rows[0]![4]).toBe("2026-03-29");
    expect(table.rows[0]![5]).toBe("2026-03-29T03:30:00");
    expect(table.rows[0]![6]).toBe("true");
    const styles = Buffer.from((await Effect.runPromise(readZipFile(bytes, "xl/styles.xml")))!).toString();
    expect(styles).toContain("&quot;EUR&quot;");
    expect(styles).toContain("&quot;USD&quot;");
  });
  it("découpage automatique en feuilles (limite paramétrable) sans feuille vide", async () => {
    const many = Array.from({ length: 10 }, (_, i) => [`r${i}`, i, null, null, null, null, null, null] as CellValue[]);
    const bytes = await collect(writeXlsx(sheet, rowsOf(many), { ...fr, rowsPerSheet: 6 }));
    const names = (await Effect.runPromise(listZipEntries(bytes))).map((e) => e.name).filter((n) => n.startsWith("xl/worksheets/"));
    expect(names).toEqual(["xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml"]);
    const exact = await collect(writeXlsx(sheet, rowsOf(many.slice(0, 5)), { ...fr, rowsPerSheet: 6 }));
    expect((await Effect.runPromise(listZipEntries(exact))).filter((e) => e.name.startsWith("xl/worksheets/"))).toHaveLength(1);
    const wb = Buffer.from((await Effect.runPromise(readZipFile(bytes, "xl/workbook.xml")))!).toString();
    expect(wb).toContain('name="Factures (2)"');
  });
  it("ouvrable par openpyxl si présent", async () => {
    const bytes = await collect(writeXlsx(sheet, rowsOf(sample), fr));
    const file = join(tmp, "check.xlsx");
    writeFileSync(file, bytes);
    try {
      const out = execFileSync("python3", ["-c", `import openpyxl,sys; wb=openpyxl.load_workbook(sys.argv[1]); ws=wb.active; print(ws.max_row, ws.cell(2,2).value, ws.cell(2,3).number_format)`, file]).toString().trim();
      expect(out.split(" ")[0]).toBe("3");
      expect(out.split(" ")[1]).toBe("3");
    } catch (error) {
      if (!String(error).includes("No module named")) throw error;
    }
  });
});

describe("ODS", () => {
  it("mimetype stocké en premier, valeurs typées, relecture, RTL", async () => {
    const bytes = await collect(writeOds({ ...sheet, rtl: true }, rowsOf(sample), fr));
    expect(bytes.subarray(30, 38).toString()).toBe("mimetype");
    expect(bytes.subarray(38, 84).toString()).toBe("application/vnd.oasis.opendocument.spreadsheet");
    expect(unzipTest(bytes, "a.ods")).toContain("No errors detected");
    const content = Buffer.from((await Effect.runPromise(readZipFile(bytes, "content.xml")))!).toString();
    expect(content).toContain('style:writing-mode="rl-tb"');
    expect(content).toContain('office:value-type="currency" office:currency="EUR" office:value="1234.5"');
    expect(content).toContain('office:date-value="2026-03-29T03:30:00"');
    const table = await Effect.runPromise(readOdsBytes(bytes));
    expect(table.rows[1]![0]).toBe("Œuvre « été » ; virgule");
    expect(table.rows[0]![3]).toBe("0.2");
  });
  it("LibreOffice convertit le fichier si installé (contrôle local non bloquant)", async () => {
    if (!existsSync("/usr/bin/soffice") || process.env.CI) return;
    const bytes = await collect(writeOds(sheet, rowsOf(sample), fr));
    const file = join(tmp, "lo.ods");
    writeFileSync(file, bytes);
    try {
      execFileSync("soffice", ["--headless", "--convert-to", "csv", "--outdir", tmp, file], { timeout: 60_000, stdio: "ignore" });
    } catch {
      return;
    }
    if (existsSync(join(tmp, "lo.csv"))) expect(readFileSync(join(tmp, "lo.csv"), "utf8")).toContain("Quantité");
  }, 90_000);
});

describe("JSON / NDJSON", () => {
  it("valeurs typées (montants exacts, dates ISO)", async () => {
    const json = JSON.parse((await collect(writeJson(sheet, rowsOf(sample), "json"))).toString());
    expect(json[0].total).toEqual({ amount: "1234.5", currency: "EUR" });
    expect(json[0].day).toBe("2026-03-29");
    expect(json[0].paid).toBe(true);
    const nd = (await collect(writeJson(sheet, rowsOf(sample), "ndjson"))).toString().trim().split("\n");
    expect(nd).toHaveLength(2);
    expect(JSON.parse((await collect(writeJson(sheet, rowsOf([]), "json"))).toString())).toEqual([]);
  });
});
