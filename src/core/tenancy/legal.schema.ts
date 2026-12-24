/**
 * Profil légal d'une organisation (Phase 0B).
 * Source unique alimentant les pages légales générées (Mentions légales, CGV, RGPD, Rétractation)
 * et les mentions obligatoires 2026 sur les factures B2B / Factur-X.
 */
import { pgTable, text, boolean, bigint, timestamp, jsonb, index } from 'drizzle-orm/pg-core';
import { organization } from '@/database/schemas/auth.schema';

export const VAT_REGIMES = ['normal', 'simplified', 'franchise_293b', 'exempt'] as const;
export type VatRegime = (typeof VAT_REGIMES)[number];

export const OPERATION_NATURES = ['goods', 'services', 'mixed'] as const;
export type OperationNature = (typeof OPERATION_NATURES)[number];

export const orgLegalProfiles = pgTable(
  'org_legal_profiles',
  {
    organizationId: text('organization_id')
      .primaryKey()
      .references(() => organization.id, { onDelete: 'cascade' }),
    /** Raison sociale officielle. */
    legalName: text('legal_name').notNull(),
    /** Nom commercial (si différent). */
    tradeName: text('trade_name'),
    /** Forme juridique (SAS, SARL, EI, Association loi 1901, Collectivité territoriale, etc.). */
    legalForm: text('legal_form'),
    /** Capital social en unités mineures (ex. 1000000 pour 10 000 EUR). */
    shareCapitalMinor: bigint('share_capital_minor', { mode: 'number' }),
    /** Libellé libre du capital social (ex. « 10 000 € »). */
    shareCapitalText: text('share_capital_text'),
    /** Numéro SIREN (9 chiffres, obligatoire factures B2B 2026). */
    siren: text('siren'),
    /** Numéro SIRET (14 chiffres). */
    siret: text('siret'),
    /** Numéro de TVA intracommunautaire (ex. FR12345678901). */
    vatNumber: text('vat_number'),
    /** Régime TVA applicable. */
    vatRegime: text('vat_regime').$type<VatRegime>().notNull().default('normal'),
    /** Option pour le paiement de la TVA d'après les débits (mention obligatoire 2026). */
    vatOnDebits: boolean('vat_on_debits').notNull().default(false),
    /** Nature par défaut des opérations (biens / services / mixte, mention 2026). */
    defaultOperationNature: text('default_operation_nature').$type<OperationNature>().notNull().default('services'),
    /** Numéro RCS + ville d'immatriculation. */
    rcsNumber: text('rcs_number'),
    rcsCity: text('rcs_city'),
    /** Numéro au Répertoire des Métiers (artisans). */
    rmNumber: text('rm_number'),
    /** Code APE / NAF. */
    apeCode: text('ape_code'),
    /** Pays ISO-2 du siège social. */
    country: text('country').notNull().default('FR'),
    headquartersAddress: text('headquarters_address'),
    headquartersPostcode: text('headquarters_postcode'),
    headquartersCity: text('headquarters_city'),
    email: text('email'),
    phone: text('phone'),
    website: text('website'),
    /** Directeur de publication (LCEN). */
    publicationDirector: text('publication_director'),
    /** Hébergeur du site (LCEN). */
    hostName: text('host_name'),
    hostAddress: text('host_address'),
    hostPhone: text('host_phone'),
    hostWebsite: text('host_website'),
    /** Médiateur de la consommation (obligatoire B2C, art. L. 612-1 C. conso). */
    mediatorName: text('mediator_name'),
    mediatorAddress: text('mediator_address'),
    mediatorWebsite: text('mediator_website'),
    mediatorEmail: text('mediator_email'),
    /** Identifiants uniques REP / éco-participation (IDU par filière). */
    repIdentifiers: jsonb('rep_identifiers').$type<Record<string, string>>().notNull().default({}),
    /** Coordonnées DPO / référent RGPD. */
    dpoName: text('dpo_name'),
    dpoEmail: text('dpo_email'),
    dpoAddress: text('dpo_address'),
    /** Coordonnées bancaires par défaut sur les factures. */
    bankIban: text('bank_iban'),
    bankBic: text('bank_bic'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('org_legal_profiles_siren_idx').on(t.siren),
  ],
);

export type OrgLegalProfileRow = typeof orgLegalProfiles.$inferSelect;
export type NewOrgLegalProfileRow = typeof orgLegalProfiles.$inferInsert;
