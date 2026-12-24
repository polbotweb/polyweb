import { describe, expect, it } from 'vitest';
import { Effect } from 'effect';
import { slugifyTeamName, filterStaffByVisibility } from '@/core/tenancy/staff';
import {
  BUSINESS_ROLE_PRESETS,
  BUSINESS_ROLE_SECTORS,
  listBusinessRolePresets,
  validateBusinessRolePermissions,
} from '@/core/tenancy/business-roles';
import { generateLegalPageTemplates, validateSiren, validateSiret } from '@/core/tenancy/legal';
import { computeWithdrawalEligibility, generateWithdrawalReference } from '@/core/tenancy/withdrawal';
import { getPhase0BTranslations } from '@/core/tenancy/i18n-0b';
import { buildFacturXml } from '@/core/einvoice';
import { renderSalesDocumentHtml } from '@/modules/sales/documents/template';
import type { OrgLegalProfileRow } from '@/core/tenancy/legal.schema';

describe('Phase 0B — Teams, Staff, Business Roles, Legal, 1-Click Withdrawal, B2B 2026 Invoices', () => {
  it('slugifyTeamName normalise les accents et caracteres speciaux', () => {
    expect(slugifyTeamName('Direction Générale & État Civil')).toBe('direction-generale-etat-civil');
    expect(slugifyTeamName('   ')).toBe('equipe');
  });

  it('filterStaffByVisibility applique strictement public / org_only / managers_only', () => {
    const rows = [
      { id: '1', visibility: 'public' as const },
      { id: '2', visibility: 'org_only' as const },
      { id: '3', visibility: 'managers_only' as const },
    ];
    expect(filterStaffByVisibility(rows, 'public').map((r) => r.id)).toEqual(['1']);
    expect(filterStaffByVisibility(rows, 'member').map((r) => r.id)).toEqual(['1', '2']);
    expect(filterStaffByVisibility(rows, 'manager').map((r) => r.id)).toEqual(['1', '2', '3']);
  });

  it('tous les presets de roles metier sont valides contre statement et couvrent 5 secteurs en 4 langues', () => {
    for (const sector of BUSINESS_ROLE_SECTORS) {
      expect(listBusinessRolePresets(sector).length).toBeGreaterThanOrEqual(2);
    }
    for (const preset of BUSINESS_ROLE_PRESETS) {
      const check = validateBusinessRolePermissions(preset.permissions);
      expect(check.valid, `${preset.key}: ${check.invalidEntries.join(', ')}`).toBe(true);
      for (const locale of ['fr', 'en', 'es', 'ar'] as const) {
        expect(preset.labels[locale].length).toBeGreaterThan(0);
        expect(preset.descriptions[locale].length).toBeGreaterThan(0);
      }
    }
    expect(validateBusinessRolePermissions({ unknownNs: ['read'] }).valid).toBe(false);
  });

  it('validateSiren / validateSiret et generateLegalPageTemplates en 4 langues', () => {
    expect(validateSiren('900500505')).toBe(true);
    expect(validateSiren('900 500 505')).toBe(true);
    expect(validateSiren('12345')).toBe(false);
    expect(validateSiret('90050050500018')).toBe(true);
    expect(validateSiret('123')).toBe(false);

    const sampleProfile: OrgLegalProfileRow = {
      organizationId: 'org-1',
      legalName: 'Librairie des Arcades SARL',
      tradeName: 'Librairie des Arcades',
      legalForm: 'SARL',
      shareCapitalMinor: 2500000,
      shareCapitalText: '25 000 EUR',
      siren: '900500505',
      siret: '90050050500018',
      vatNumber: 'FR68900500505',
      vatRegime: 'normal',
      vatOnDebits: true,
      defaultOperationNature: 'goods',
      rcsNumber: '900 500 505',
      rcsCity: 'Annecy',
      rmNumber: null,
      apeCode: '4761Z',
      country: 'FR',
      headquartersAddress: '18 Rue Sainte-Claire',
      headquartersPostcode: '74000',
      headquartersCity: 'Annecy',
      email: 'librairie@arcades-annecy.demo',
      phone: '+33 4 50 51 22 10',
      website: null,
      publicationDirector: 'Gerance Arcades',
      hostName: 'Hebergeur Alpes',
      hostAddress: 'Annecy-le-Vieux',
      hostPhone: null,
      hostWebsite: null,
      mediatorName: 'Mediateur Commerce',
      mediatorAddress: null,
      mediatorWebsite: 'https://mediation.example',
      mediatorEmail: null,
      repIdentifiers: { emballages: 'FR123456_01ABCD' },
      dpoName: 'DPO Arcades',
      dpoEmail: 'dpo@arcades-annecy.demo',
      dpoAddress: null,
      bankIban: null,
      bankBic: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    for (const locale of ['fr', 'en', 'es', 'ar'] as const) {
      const pages = generateLegalPageTemplates(sampleProfile, locale);
      expect(pages.length).toBe(4);
      expect(pages[0]!.sections[0]!.body).toContain('900500505');
    }
    const frPages = generateLegalPageTemplates(sampleProfile, 'fr');
    expect(frPages.find((p) => p.slug === 'cgv')?.sections[0]?.body).toContain('débits');
  });

  it('computeWithdrawalEligibility applique la regle des 14 jours et les exceptions L. 221-28', () => {
    const ref = new Date('2026-06-20T10:00:00Z');
    const day5 = new Date('2026-06-25T10:00:00Z');
    const day15 = new Date('2026-07-05T10:00:00Z');

    const ok = computeWithdrawalEligibility({ referenceDate: ref, now: day5 });
    expect(ok.eligible).toBe(true);
    expect(ok.remainingDays).toBe(9);

    const expired = computeWithdrawalEligibility({ referenceDate: ref, now: day15 });
    expect(expired.eligible).toBe(false);
    expect(expired.reasonCode).toBe('DEADLINE_EXPIRED');

    const exempt = computeWithdrawalEligibility({ referenceDate: ref, now: day5, exempt: true, exemptReason: 'perishable' });
    expect(exempt.eligible).toBe(false);
    expect(exempt.reasonCode).toBe('EXEMPT_L221_28');

    const dup = computeWithdrawalEligibility({ referenceDate: ref, now: day5, alreadyWithdrawn: true });
    expect(dup.eligible).toBe(false);
    expect(dup.reasonCode).toBe('ALREADY_WITHDRAWN');

    expect(generateWithdrawalReference(ref)).toMatch(/^RET-2026-[A-F0-9]{8}$/);
  });

  it('Factur-X CII et gabarit HTML incluent les 4 mentions B2B obligatoires 2026', async () => {
    const { xml } = await Effect.runPromise(
      buildFacturXml({
        typeCode: '380',
        number: 'FA-2026-0001',
        issueDate: '2026-09-15',
        currency: 'EUR',
        seller: {
          name: 'Librairie des Arcades SARL',
          vatId: 'FR68900500505',
          legalId: { value: '900500505', scheme: '0002' },
          address: { line1: '18 Rue Sainte-Claire', postcode: '74000', city: 'Annecy', country: 'FR' },
        },
        buyer: {
          name: 'Client Pro SAS',
          vatId: 'FR12345678901',
          legalId: { value: '123456789', scheme: '0002' },
          address: { line1: '1 Rue de la Paix', postcode: '74000', city: 'Annecy', country: 'FR' },
        },
        deliveryAddress: { line1: 'Entrepot Meythet', postcode: '74960', city: 'Meythet', country: 'FR' },
        operationNature: 'mixed',
        vatOnDebits: true,
        dueDate: '2026-10-15',
        lines: [
          { id: '1', name: 'Lot ouvrages + conseil', quantity: '1', unitPriceMinor: 10000, netMinor: 10000, vatCategory: 'S', vatRatePercent: '20' },
        ],
      }),
    );

    expect(xml).toContain('schemeID="0002">900500505');
    expect(xml).toContain('schemeID="0002">123456789');
    expect(xml).toContain('<ram:ShipToTradeParty>');
    expect(xml).toContain('Entrepot Meythet');
    expect(xml).toContain('livraison de biens et prestation de services');
    expect(xml).toContain("Option pour le paiement de la taxe d&apos;après les débits");

    const html = renderSalesDocumentHtml(
      {
        kind: 'invoice',
        number: 'FA-2026-0001',
        title: 'Commande pro',
        status: 'ISSUED',
        currency: 'EUR',
        customerName: 'Client Pro SAS',
        customerAddress: '1 Rue de la Paix, 74000 Annecy',
        customerVatNumber: 'FR12345678901',
        customerSiren: '123456789',
        deliveryAddress: 'Entrepot Meythet, 74960 Meythet',
        operationNature: 'mixed',
        vatOnDebits: true,
        customerEmail: 'pro@example.test',
        issueDate: '2026-09-15',
        dueDate: '2026-10-15',
        validUntil: null,
        netMinor: 10000,
        taxMinor: 2000,
        grossMinor: 12000,
        paidMinor: 0,
        creditedMinor: 0,
        taxMention: null,
        notes: null,
        lines: [{ description: 'Lot', quantity: '1', unitPriceMinor: 10000, discountPercent: '0', ratePercent: '20', netMinor: 10000 }],
      },
      { locale: 'fr', sellerName: 'Librairie des Arcades' },
    );
    expect(html).toContain('123456789');
    expect(html).toContain('Entrepot Meythet');
    expect(html).toContain('Livraison de biens et prestation de services');
    expect(html).toContain('débits');
  });

  it('traductions Phase 0B disponibles dans les 4 langues (fr, en, es, ar)', () => {
    for (const locale of ['fr', 'en', 'es', 'ar'] as const) {
      const t = getPhase0BTranslations(locale);
      expect(t.nav.teams.length).toBeGreaterThan(0);
      expect(t.withdrawal.footerLink.length).toBeGreaterThan(0);
      expect(t.legal.generatePages.length).toBeGreaterThan(0);
    }
  });
});
