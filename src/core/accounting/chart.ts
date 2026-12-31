/**
 * core/accounting — plan de comptes, rôles comptables et journaux par organisation (pur).
 *
 * Les défauts reproduisent EXACTEMENT les constantes historiques de l'export FEC
 * (411000, 706000, 445710, 512000, 401000, 607000, 445660 ; journaux VE / HA / BQ) :
 * tant qu'une organisation ne modifie rien, ses écritures et son FEC sont inchangés.
 * Les comptes de rapprochement bancaire (frais, écarts, change, escompte, attente, virements
 * internes, avances) suivent le Plan comptable général français et restent modifiables.
 */
import { Data, Effect } from "effect";
import type { VatRegime } from "@/core/tenancy/legal.schema";
import type { ChartPreset } from "./presets";

export const ACCOUNT_KINDS = ["asset", "liability", "equity", "income", "expense"] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];

/** Rôles : chaque usage comptable de l'application pointe vers un compte du plan. */
export const ACCOUNT_ROLES = [
  "receivable", "payable", "revenue", "expense", "vatCollected", "vatDeductible", "bank",
  "bankFees", "writeOffLoss", "writeOffGain", "fxLoss", "fxGain", "discountGiven", "discountReceived",
  "suspense", "internalTransfer", "customerAdvance", "supplierAdvance", "paymentClearing",
] as const;
export type AccountRole = (typeof ACCOUNT_ROLES)[number];

export const JOURNAL_KINDS = ["sales", "purchases", "bank", "misc", "opening", "closing"] as const;
export type JournalKind = (typeof JOURNAL_KINDS)[number];

export const VAT_DECLARATION_PERIODS = ["monthly", "quarterly", "annual", "none"] as const;
export type VatDeclarationPeriod = (typeof VAT_DECLARATION_PERIODS)[number];

export interface ChartAccount {
  readonly code: string;
  readonly label: string;
  readonly kind: AccountKind;
}

export interface Journal {
  readonly code: string;
  readonly label: string;
}

export interface AccountingGeneralSettings {
  readonly chartPreset: ChartPreset;
  readonly vatRegime: VatRegime;
  readonly vatDeclarationPeriod: VatDeclarationPeriod;
  readonly autoPostEntries: boolean;
  readonly defaultCurrency: string;
  readonly fiscalYearStartMonth: number;
  readonly fiscalYearStartDay: number;
  readonly analyticAxes: readonly string[];
  readonly sirenOverride: string | null;
}

export const DEFAULT_GENERAL_SETTINGS: AccountingGeneralSettings = {
  chartPreset: "pcg_company",
  vatRegime: "normal",
  vatDeclarationPeriod: "monthly",
  autoPostEntries: true,
  defaultCurrency: "EUR",
  fiscalYearStartMonth: 1,
  fiscalYearStartDay: 1,
  analyticAxes: [],
  sirenOverride: null,
};

export interface AccountingConfig {
  /** Compte (numéro + libellé) de chaque rôle. */
  readonly roles: Readonly<Record<AccountRole, ChartAccount>>;
  readonly journals: Readonly<Record<JournalKind, Journal>>;
  /** Plan complet (défauts + comptes de l'organisation), trié par numéro. */
  readonly accounts: readonly ChartAccount[];
  /** Lettrage des comptes de tiers à l'export (FEC `EcritureLet` / `DateLet`). */
  readonly letteringEnabled: boolean;
  /** Paramètres généraux de comptabilité de l'organisation. */
  readonly general: AccountingGeneralSettings;
}

/** Comptes par défaut : PCG France, identiques aux constantes historiques du FEC. */
export const DEFAULT_ROLE_ACCOUNTS: Readonly<Record<AccountRole, ChartAccount>> = {
  receivable: { code: "411000", label: "Clients", kind: "asset" },
  payable: { code: "401000", label: "Fournisseurs", kind: "liability" },
  revenue: { code: "706000", label: "Prestations de services", kind: "income" },
  expense: { code: "607000", label: "Achats de marchandises", kind: "expense" },
  vatCollected: { code: "445710", label: "TVA collectée", kind: "liability" },
  vatDeductible: { code: "445660", label: "TVA déductible", kind: "asset" },
  bank: { code: "512000", label: "Banque", kind: "asset" },
  bankFees: { code: "627000", label: "Services bancaires et assimilés", kind: "expense" },
  writeOffLoss: { code: "658000", label: "Charges diverses de gestion courante", kind: "expense" },
  writeOffGain: { code: "758000", label: "Produits divers de gestion courante", kind: "income" },
  fxLoss: { code: "666000", label: "Pertes de change", kind: "expense" },
  fxGain: { code: "766000", label: "Gains de change", kind: "income" },
  discountGiven: { code: "665000", label: "Escomptes accordés", kind: "expense" },
  discountReceived: { code: "765000", label: "Escomptes obtenus", kind: "income" },
  suspense: { code: "471000", label: "Comptes d'attente", kind: "asset" },
  internalTransfer: { code: "580000", label: "Virements internes", kind: "asset" },
  customerAdvance: { code: "419100", label: "Clients - Avances et acomptes reçus", kind: "liability" },
  supplierAdvance: { code: "409100", label: "Fournisseurs - Avances et acomptes versés", kind: "asset" },
  paymentClearing: { code: "511500", label: "Encaissements PSP en transit", kind: "asset" },
};

export const DEFAULT_JOURNALS: Readonly<Record<JournalKind, Journal>> = {
  sales: { code: "VE", label: "Ventes" },
  purchases: { code: "HA", label: "Achats" },
  bank: { code: "BQ", label: "Banque" },
  misc: { code: "OD", label: "Opérations diverses" },
  opening: { code: "AN", label: "À-Nouveaux" },
  closing: { code: "CL", label: "Clôture" },
};

export const DEFAULT_ACCOUNTS: readonly ChartAccount[] = Object.values(DEFAULT_ROLE_ACCOUNTS)
  .sort((a, b) => a.code.localeCompare(b.code));

export const DEFAULT_ACCOUNTING_CONFIG: AccountingConfig = {
  roles: DEFAULT_ROLE_ACCOUNTS,
  journals: DEFAULT_JOURNALS,
  accounts: DEFAULT_ACCOUNTS,
  letteringEnabled: true,
  general: DEFAULT_GENERAL_SETTINGS,
};

export class AccountingConfigError extends Data.TaggedError("AccountingConfigError")<{
  readonly reason: "account_code" | "account_label" | "journal_code" | "journal_label" | "unknown_account" | "duplicate_journal";
  readonly detail: string;
}> {
  override get message() {
    return `Paramétrage comptable invalide (${this.reason}) : ${this.detail}`;
  }
}

export const ACCOUNT_CODE = /^[0-9A-Za-z]{3,20}$/;
const JOURNAL_CODE = /^[0-9A-Z]{2,10}$/;

export const validateAccount = (input: ChartAccount): Effect.Effect<ChartAccount, AccountingConfigError> => {
  const code = input.code.trim();
  const label = input.label.trim();
  if (!ACCOUNT_CODE.test(code)) return Effect.fail(new AccountingConfigError({ reason: "account_code", detail: code }));
  if (label.length === 0 || label.length > 120) return Effect.fail(new AccountingConfigError({ reason: "account_label", detail: code }));
  return Effect.succeed({ code, label, kind: input.kind });
};

export const validateJournal = (input: Journal): Effect.Effect<Journal, AccountingConfigError> => {
  const code = input.code.trim().toUpperCase();
  const label = input.label.trim();
  if (!JOURNAL_CODE.test(code)) return Effect.fail(new AccountingConfigError({ reason: "journal_code", detail: code }));
  if (label.length === 0 || label.length > 60) return Effect.fail(new AccountingConfigError({ reason: "journal_label", detail: code }));
  return Effect.succeed({ code, label });
};

export interface TenantAccountingOverride {
  readonly accounts?: readonly (ChartAccount & { readonly active?: boolean })[];
  readonly roleCodes?: Partial<Record<AccountRole, string>>;
  readonly journals?: Partial<Record<JournalKind, Journal>>;
  readonly letteringEnabled?: boolean;
  readonly general?: Partial<AccountingGeneralSettings>;
}

/**
 * Fusionne le plan par défaut avec les surcharges du tenant :
 * - les comptes du tenant complètent ou renomment les défauts ; un compte désactivé disparaît du
 *   plan actif sauf s'il est encore référencé par un rôle (auquel cas son code reste résolvable) ;
 * - un rôle non surchargé pointe vers son compte par défaut ; un journal non surchargé garde son défaut.
 */
export const resolveAccountingConfig = (override: TenantAccountingOverride = {}): AccountingConfig => {
  const byCode = new Map<string, ChartAccount & { active: boolean }>(
    DEFAULT_ACCOUNTS.map((account) => [account.code, { ...account, active: true }]),
  );
  for (const row of override.accounts ?? []) {
    byCode.set(row.code, { code: row.code, label: row.label, kind: row.kind, active: row.active ?? true });
  }
  const roles = Object.fromEntries(ACCOUNT_ROLES.map((role) => {
    const code = override.roleCodes?.[role] ?? DEFAULT_ROLE_ACCOUNTS[role].code;
    const found = byCode.get(code) ?? DEFAULT_ROLE_ACCOUNTS[role];
    return [role, { code: found.code, label: found.label, kind: found.kind }];
  })) as Record<AccountRole, ChartAccount>;

  const journals = Object.fromEntries(JOURNAL_KINDS.map((kind) => {
    const custom = override.journals?.[kind];
    return [kind, custom ? { code: custom.code.toUpperCase(), label: custom.label } : DEFAULT_JOURNALS[kind]];
  })) as Record<JournalKind, Journal>;

  const accounts = [...byCode.values()]
    .filter((account) => account.active)
    .map(({ code, label, kind }) => ({ code, label, kind }))
    .sort((a, b) => a.code.localeCompare(b.code));

  const general: AccountingGeneralSettings = {
    ...DEFAULT_GENERAL_SETTINGS,
    ...(override.general ?? {}),
  };

  return { roles, journals, accounts, letteringEnabled: override.letteringEnabled ?? true, general };
};

/** Valide les surcharges avant enregistrement (comptes connus, journaux valides et distincts). */
export const validateAccountingSettings = (
  input: { readonly roleCodes?: Partial<Record<AccountRole, string>>; readonly journals?: Partial<Record<JournalKind, Journal>> },
  accounts: readonly ChartAccount[],
): Effect.Effect<{ readonly roleCodes: Partial<Record<AccountRole, string>>; readonly journals: Partial<Record<JournalKind, Journal>> }, AccountingConfigError> =>
  Effect.gen(function* () {
    const known = new Set(accounts.map((a) => a.code));
    const roleCodes: Partial<Record<AccountRole, string>> = {};
    for (const role of ACCOUNT_ROLES) {
      const raw = input.roleCodes?.[role]?.trim();
      if (!raw) continue;
      if (!known.has(raw)) return yield* Effect.fail(new AccountingConfigError({ reason: "unknown_account", detail: `${role}: ${raw}` }));
      if (raw !== DEFAULT_ROLE_ACCOUNTS[role].code) roleCodes[role] = raw;
    }
    const journals: Partial<Record<JournalKind, Journal>> = {};
    const seen = new Set<string>();
    for (const kind of JOURNAL_KINDS) {
      const raw = input.journals?.[kind];
      const effective = raw ? yield* validateJournal(raw) : DEFAULT_JOURNALS[kind];
      if (seen.has(effective.code)) return yield* Effect.fail(new AccountingConfigError({ reason: "duplicate_journal", detail: effective.code }));
      seen.add(effective.code);
      if (raw && (effective.code !== DEFAULT_JOURNALS[kind].code || effective.label !== DEFAULT_JOURNALS[kind].label)) journals[kind] = effective;
    }
    return { roleCodes, journals };
  });

/**
 * Code de lettrage alphabétique croissant sans trou (1 → AA, 2 → AB, …, 26 → AZ, 27 → BA, …,
 * 676 → ZZ, 677 → AAA) : lisible dans un FEC (`EcritureLet`), 2 lettres au minimum comme dans les
 * progiciels comptables français.
 */
export const letteringCode = (sequence: number): string => {
  if (!Number.isInteger(sequence) || sequence < 1) throw new RangeError(`Invalid lettering sequence: ${sequence}`);
  let n = sequence - 1;
  let letters = "";
  for (let width = 2; ; width++) {
    const block = 26 ** width;
    if (n < block) {
      for (let i = 0; i < width; i++) {
        letters = String.fromCharCode(65 + (n % 26)) + letters;
        n = Math.floor(n / 26);
      }
      return letters;
    }
    n -= block;
  }
};
