import { describe, expect, it } from 'vitest';
import { BANKING_CSV, FORMS_CSV, ORG_AUDIT_CSV, PLATFORM_AUDIT_CSV, accountingCsvDialect, legacyCsv, legacyCsvCell } from '@/core/exports/legacy-csv';

describe('core/exports/legacy-csv — dialectes historiques (sortie identique + anti-injection)', () => {
  it('banque : `;`, BOM, CRLF, guillemets minimaux, nombres signés exemptés', () => {
    expect(legacyCsv(['date', 'libellé'], [['2026-01-02', 'Café; "noir"'], [-12.5, '-12,50'], ['=SUM(A1)', null]], BANKING_CSV)).toBe(
      '\uFEFFdate;libellé\r\n2026-01-02;"Café; ""noir"""\r\n-12.5;-12,50\r\n\'=SUM(A1);\r\n',
    );
  });

  it("audit d'organisation : `,`, BOM, tout entre guillemets, en-tête brut, dates ISO", () => {
    expect(legacyCsv(['a', 'b'], [[new Date('2026-01-02T03:04:05.000Z'), '@cmd'], [null, 'x']], ORG_AUDIT_CSV)).toBe(
      '\uFEFFa,b\r\n"2026-01-02T03:04:05.000Z","\'@cmd"\r\n"","x"\r\n',
    );
  });

  it('formulaires : listes jointes, objets JSON, en-têtes échappés', () => {
    expect(legacyCsv(['id', '+label'], [['1', ['a', 'b']], ['2', { k: 1 }]], FORMS_CSV)).toBe('\uFEFF"id","\'+label"\r\n"1","a; b"\r\n"2","{""k"":1}"\r\n');
  });

  it('comptabilité : séparateur réglable, sans BOM, guillemets sur `,` `;` `"`, injection neutralisée (nouveau)', () => {
    expect(legacyCsv(['journal', 'label'], [['VE', 'Vente, client'], ['VE', '=HYPERLINK("x")'], ['VE', '-12.50']], accountingCsvDialect())).toBe(
      'journal;label\r\nVE;"Vente, client"\r\nVE;"\'=HYPERLINK(""x"")"\r\nVE;-12.50\r\n',
    );
    expect(legacyCsv(['a', 'b'], [['1', '2']], accountingCsvDialect('|'))).toBe('a|b\r\n1|2\r\n');
  });

  it('audit plateforme hérité : `,`, LF, ni BOM ni fin finale, injection neutralisée (nouveau)', () => {
    expect(legacyCsv(['id', 'user'], [['1', 'Ann, B'], ['2', '-2+3']], PLATFORM_AUDIT_CSV)).toBe('id,user\n1,"Ann, B"\n2,\'-2+3');
  });

  it('retire les caractères de contrôle et marques bidi, nombres exemptés selon le dialecte', () => {
    expect(legacyCsvCell('a\u202Eb\u0007c', BANKING_CSV)).toBe('abc');
    expect(legacyCsvCell(-5, ORG_AUDIT_CSV)).toBe('"\'-5"');
    expect(legacyCsvCell(-5, BANKING_CSV)).toBe('-5');
    expect(legacyCsvCell('\tx', BANKING_CSV)).toBe("'\tx");
  });
});
