/**
 * Services Effect pour le profil légal d'organisation (org_legal_profiles) et génération
 * des pages légales pré-remplies (Mentions légales LCEN, CGV, Confidentialité RGPD, Rétractation 2026).
 */
import { Effect } from 'effect';
import { eq } from 'drizzle-orm';
import { getDrizzle } from '@/database/drizzle';
import { orgLegalProfiles, type NewOrgLegalProfileRow, type OrgLegalProfileRow } from './legal.schema';
import { tenantScope } from './scope';
import { dbTry } from '@/lib/effect/run';
import { logAuditEventEffect } from '@/lib/audit';
import { ValidationError } from '@/lib/effect/errors';
import type { Locale as SupportedLocale } from '@i18n/config';

export const SIREN_REGEX = /^\d{9}$/;
export const SIRET_REGEX = /^\d{14}$/;

export function normalizeDigits(value: string | null | undefined): string | null {
  if (!value) return null;
  const cleaned = value.replace(/\s+/g, '').trim();
  return cleaned.length > 0 ? cleaned : null;
}

export function validateSiren(siren: string | null | undefined): boolean {
  const cleaned = normalizeDigits(siren);
  if (!cleaned) return true;
  return SIREN_REGEX.test(cleaned);
}

export function validateSiret(siret: string | null | undefined): boolean {
  const cleaned = normalizeDigits(siret);
  if (!cleaned) return true;
  return SIRET_REGEX.test(cleaned);
}

export const getOrgLegalProfile = (organizationId: string) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const [row] = yield* dbTry('tenancy.legal.18', () =>
      db.select().from(orgLegalProfiles).where(tenantScope(orgLegalProfiles.organizationId, organizationId)),
    );
    return row ?? null;
  });

export type UpsertOrgLegalProfileInput = Omit<NewOrgLegalProfileRow, 'createdAt' | 'updatedAt'> & {
  readonly actorUserId?: string | null;
};

export const upsertOrgLegalProfile = (input: UpsertOrgLegalProfileInput) =>
  Effect.gen(function* () {
    const legalName = input.legalName?.trim();
    if (!legalName) {
      return yield* Effect.fail(new ValidationError({ issues: [{ path: 'legalName', message: 'La raison sociale est requise' }] }));
    }
    const siren = normalizeDigits(input.siren);
    const siret = normalizeDigits(input.siret);
    if (!validateSiren(siren)) {
      return yield* Effect.fail(new ValidationError({ issues: [{ path: 'siren', message: 'Le SIREN doit contenir exactement 9 chiffres' }] }));
    }
    if (!validateSiret(siret)) {
      return yield* Effect.fail(new ValidationError({ issues: [{ path: 'siret', message: 'Le SIRET doit contenir exactement 14 chiffres' }] }));
    }
    const derivedSiren = siren ?? (siret ? siret.slice(0, 9) : null);
    const db = getDrizzle();
    const now = new Date();
    const payload = {
      organizationId: input.organizationId,
      legalName,
      tradeName: input.tradeName?.trim() || null,
      legalForm: input.legalForm?.trim() || null,
      shareCapitalMinor: input.shareCapitalMinor ?? null,
      shareCapitalText: input.shareCapitalText?.trim() || null,
      siren: derivedSiren,
      siret,
      vatNumber: input.vatNumber?.trim().toUpperCase() || null,
      vatRegime: input.vatRegime ?? 'normal',
      vatOnDebits: Boolean(input.vatOnDebits),
      defaultOperationNature: input.defaultOperationNature ?? 'services',
      rcsNumber: input.rcsNumber?.trim() || null,
      rcsCity: input.rcsCity?.trim() || null,
      rmNumber: input.rmNumber?.trim() || null,
      apeCode: input.apeCode?.trim().toUpperCase() || null,
      country: (input.country?.trim() || 'FR').toUpperCase(),
      headquartersAddress: input.headquartersAddress?.trim() || null,
      headquartersPostcode: input.headquartersPostcode?.trim() || null,
      headquartersCity: input.headquartersCity?.trim() || null,
      email: input.email?.trim() || null,
      phone: input.phone?.trim() || null,
      website: input.website?.trim() || null,
      publicationDirector: input.publicationDirector?.trim() || null,
      hostName: input.hostName?.trim() || null,
      hostAddress: input.hostAddress?.trim() || null,
      hostPhone: input.hostPhone?.trim() || null,
      hostWebsite: input.hostWebsite?.trim() || null,
      mediatorName: input.mediatorName?.trim() || null,
      mediatorAddress: input.mediatorAddress?.trim() || null,
      mediatorWebsite: input.mediatorWebsite?.trim() || null,
      mediatorEmail: input.mediatorEmail?.trim() || null,
      repIdentifiers: input.repIdentifiers ?? {},
      dpoName: input.dpoName?.trim() || null,
      dpoEmail: input.dpoEmail?.trim() || null,
      dpoAddress: input.dpoAddress?.trim() || null,
      bankIban: input.bankIban?.trim() || null,
      bankBic: input.bankBic?.trim() || null,
      updatedAt: now,
    };

    const [row] = yield* dbTry('tenancy.legal.19', () =>
      db
        .insert(orgLegalProfiles)
        .values({ ...payload, createdAt: now })
        .onConflictDoUpdate({
          target: orgLegalProfiles.organizationId,
          set: payload,
        })
        .returning(),
    );

    yield* logAuditEventEffect({
      userId: input.actorUserId ?? null,
      organizationId: input.organizationId,
      module: 'tenancy',
      action: 'tenancy.legal.upsert',
      resource: 'org_legal_profile',
      resourceId: input.organizationId,
      metadata: { legalName, siren: derivedSiren, vatOnDebits: payload.vatOnDebits },
    });
    return row!;
  });

export interface GeneratedLegalPage {
  readonly slug: string;
  readonly title: string;
  readonly metaDescription: string;
  readonly sections: readonly { readonly heading: string; readonly body: string }[];
}

function formatAddress(p: OrgLegalProfileRow): string {
  return [p.headquartersAddress, [p.headquartersPostcode, p.headquartersCity].filter(Boolean).join(' '), p.country]
    .filter(Boolean)
    .join(', ');
}

/**
 * Génère les 4 pages légales pré-remplies depuis `org_legal_profiles` dans la langue demandée.
 */
export function generateLegalPageTemplates(
  profile: OrgLegalProfileRow,
  locale: SupportedLocale = 'fr',
): readonly GeneratedLegalPage[] {
  const addr = formatAddress(profile) || '—';
  const name = profile.tradeName ? `${profile.legalName} (${profile.tradeName})` : profile.legalName;
  const rcs = [profile.rcsNumber, profile.rcsCity].filter(Boolean).join(' ');
  const vatLine =
    profile.vatRegime === 'franchise_293b'
      ? 'TVA non applicable, art. 293 B du CGI'
      : profile.vatNumber || '—';
  const debitsNote = profile.vatOnDebits
    ? 'Option pour le paiement de la taxe d après les débits.'
    : '';
  const repEntries = Object.entries(profile.repIdentifiers ?? {});
  const repText = repEntries.length > 0 ? repEntries.map(([k, v]) => `${k} : ${v}`).join(' ; ') : '';

  if (locale === 'en') {
    return [
      {
        slug: 'legal-notice',
        title: `Legal notice - ${profile.legalName}`,
        metaDescription: `Legal notice and publisher information for ${profile.legalName}.`,
        sections: [
          {
            heading: 'Publisher',
            body: `${name}, ${profile.legalForm ?? ''}${profile.shareCapitalText ? `, share capital ${profile.shareCapitalText}` : ''}. Registered office: ${addr}. SIREN: ${profile.siren ?? '—'} | SIRET: ${profile.siret ?? '—'}.${rcs ? ` RCS: ${rcs}.` : ''}${profile.rmNumber ? ` RM: ${profile.rmNumber}.` : ''} VAT: ${vatLine}.`,
          },
          {
            heading: 'Publication director & Hosting',
            body: `Publication director: ${profile.publicationDirector ?? profile.legalName}. Contact: ${profile.email ?? '—'} / ${profile.phone ?? '—'}. Host: ${profile.hostName ?? '—'} (${profile.hostAddress ?? '—'}).`,
          },
          {
            heading: 'Consumer mediation',
            body: profile.mediatorName
              ? `In case of dispute (art. L. 612-1 French Consumer Code): ${profile.mediatorName}, ${profile.mediatorAddress ?? ''}, ${profile.mediatorWebsite ?? profile.mediatorEmail ?? ''}.`
              : 'Consumer mediation details available upon request.',
          },
        ],
      },
      {
        slug: 'terms-of-sale',
        title: `Terms of sale - ${profile.legalName}`,
        metaDescription: `General terms and conditions of sale for ${profile.legalName}.`,
        sections: [
          {
            heading: 'Seller identification',
            body: `Sales are concluded with ${name}, registered at ${addr} (SIREN ${profile.siren ?? '—'}). ${debitsNote}`,
          },
          {
            heading: 'Right of withdrawal (14 days, 1-click)',
            body: 'Consumers have 14 calendar days from delivery or contract conclusion to exercise their right of withdrawal directly online via the dedicated 1-click withdrawal button (EU Directive 2023/2673, art. L. 221-21), with immediate durable confirmation.',
          },
        ],
      },
      {
        slug: 'privacy-policy',
        title: `Privacy policy - ${profile.legalName}`,
        metaDescription: `Personal data protection and GDPR policy of ${profile.legalName}.`,
        sections: [
          {
            heading: 'Data controller & DPO',
            body: `Data controller: ${profile.legalName}, ${addr}. DPO / GDPR contact: ${profile.dpoName ?? profile.legalName} (${profile.dpoEmail ?? profile.email ?? '—'}).`,
          },
          {
            heading: 'Your rights',
            body: 'You may request access, rectification, portability, or erasure of your personal data at any time from your account or by contacting our DPO. Accounting documents are retained for 10 years as required by law.',
          },
        ],
      },
      {
        slug: 'withdrawal-policy',
        title: `Right of withdrawal - ${profile.legalName}`,
        metaDescription: `1-click statutory withdrawal policy for ${profile.legalName}.`,
        sections: [
          {
            heading: 'How to withdraw in 1 click',
            body: `Use the dedicated withdrawal button available in the site footer and in your customer portal order/subscription details within 14 days. Immediate confirmation is sent on a durable medium by ${profile.legalName}.`,
          },
        ],
      },
    ];
  }

  if (locale === 'es') {
    return [
      {
        slug: 'aviso-legal',
        title: `Aviso legal - ${profile.legalName}`,
        metaDescription: `Aviso legal de ${profile.legalName}.`,
        sections: [
          {
            heading: 'Editor',
            body: `${name}, ${profile.legalForm ?? ''}. Domicilio social: ${addr}. SIREN: ${profile.siren ?? '—'} | SIRET: ${profile.siret ?? '—'}. IVA: ${vatLine}.`,
          },
          {
            heading: 'Director de publicación y alojamiento',
            body: `Director: ${profile.publicationDirector ?? profile.legalName}. Alojamiento: ${profile.hostName ?? '—'} (${profile.hostAddress ?? '—'}).`,
          },
        ],
      },
      {
        slug: 'condiciones-venta',
        title: `Condiciones generales de venta - ${profile.legalName}`,
        metaDescription: `Condiciones de venta de ${profile.legalName}.`,
        sections: [
          {
            heading: 'Vendedor y desistimiento en 1 clic',
            body: `Vendedor: ${name} (${addr}). El consumidor dispone de 14 días y de un botón de desistimiento en 1 clic (Directiva UE 2023/2673) con confirmación inmediata en soporte duradero. ${debitsNote}`,
          },
        ],
      },
      {
        slug: 'politica-privacidad',
        title: `Política de privacidad - ${profile.legalName}`,
        metaDescription: `Protección de datos RGPD de ${profile.legalName}.`,
        sections: [
          {
            heading: 'Responsable y DPO',
            body: `Responsable: ${profile.legalName}. Contacto RGPD/DPO: ${profile.dpoEmail ?? profile.email ?? '—'}.`,
          },
        ],
      },
      {
        slug: 'derecho-desistimiento',
        title: `Derecho de desistimiento - ${profile.legalName}`,
        metaDescription: `Política de desistimiento en 1 clic de ${profile.legalName}.`,
        sections: [
          {
            heading: 'Ejercicio en 1 clic',
            body: 'Utilice el botón de desistimiento en el pie de página o en su portal de cliente en un plazo de 14 días.',
          },
        ],
      },
    ];
  }

  if (locale === 'ar') {
    return [
      {
        slug: 'legal-notice',
        title: `إشعار قانوني - ${profile.legalName}`,
        metaDescription: `الإشعار القانوني لـ ${profile.legalName}.`,
        sections: [
          {
            heading: 'الناشر',
            body: `${name}، العنوان: ${addr}. SIREN: ${profile.siren ?? '—'} | SIRET: ${profile.siret ?? '—'}. ضريبة القيمة المضافة: ${vatLine}.`,
          },
          {
            heading: 'مدير النشر والاستضافة',
            body: `مدير النشر: ${profile.publicationDirector ?? profile.legalName}. الاستضافة: ${profile.hostName ?? '—'}.`,
          },
        ],
      },
      {
        slug: 'terms-of-sale',
        title: `شروط البيع - ${profile.legalName}`,
        metaDescription: `شروط البيع العامة لـ ${profile.legalName}.`,
        sections: [
          {
            heading: 'حق الانسحاب بنقرة واحدة (14 يوماً)',
            body: `تتم المبيعات مع ${name}. يحق للمستهلك ممارسة حق الانسحاب خلال 14 يوماً عبر زر الانسحاب بنقرة واحدة مع تأكيد فوري.`,
          },
        ],
      },
      {
        slug: 'privacy-policy',
        title: `سياسة الخصوصية - ${profile.legalName}`,
        metaDescription: `حماية البيانات الشخصية لـ ${profile.legalName}.`,
        sections: [
          {
            heading: 'مسؤول حماية البيانات',
            body: `المسؤول: ${profile.legalName}. البريد: ${profile.dpoEmail ?? profile.email ?? '—'}.`,
          },
        ],
      },
      {
        slug: 'withdrawal-policy',
        title: `سياسة الانسحاب - ${profile.legalName}`,
        metaDescription: `سياسة الانسحاب بنقرة واحدة لـ ${profile.legalName}.`,
        sections: [
          {
            heading: 'كيفية الانسحاب بنقرة واحدة',
            body: 'استخدم زر الانسحاب المخصص في تذييل الموقع أو في بوابة العملاء خلال 14 يوماً.',
          },
        ],
      },
    ];
  }

  // Français (défaut, conformité LCEN + Code de la consommation 2026)
  return [
    {
      slug: 'mentions-legales',
      title: `Mentions légales - ${profile.legalName}`,
      metaDescription: `Mentions légales LCEN de ${profile.legalName}.`,
      sections: [
        {
          heading: 'Éditeur du site',
          body: `${name}${profile.legalForm ? `, ${profile.legalForm}` : ''}${profile.shareCapitalText ? ` au capital de ${profile.shareCapitalText}` : ''}. Siège social : ${addr}. SIREN : ${profile.siren ?? '—'} | SIRET : ${profile.siret ?? '—'}.${rcs ? ` RCS ${rcs}.` : ''}${profile.rmNumber ? ` RM : ${profile.rmNumber}.` : ''}${profile.apeCode ? ` Code APE : ${profile.apeCode}.` : ''} TVA : ${vatLine}.${repText ? ` Identifiants REP : ${repText}.` : ''}`,
        },
        {
          heading: 'Direction de la publication et hébergement',
          body: `Directeur de la publication : ${profile.publicationDirector ?? profile.legalName}. Contact : ${profile.email ?? '—'}${profile.phone ? ` | ${profile.phone}` : ''}. Hébergeur : ${profile.hostName ?? '—'}${profile.hostAddress ? `, ${profile.hostAddress}` : ''}${profile.hostPhone ? ` (${profile.hostPhone})` : ''}.`,
        },
        {
          heading: 'Médiation de la consommation (art. L. 612-1 C. conso)',
          body: profile.mediatorName
            ? `En cas de litige, le consommateur peut saisir gratuitement : ${profile.mediatorName}${profile.mediatorAddress ? `, ${profile.mediatorAddress}` : ''}${profile.mediatorWebsite ? ` (${profile.mediatorWebsite})` : ''}${profile.mediatorEmail ? ` - ${profile.mediatorEmail}` : ''}.`
            : 'Coordonnées du médiateur de la consommation communiquées sur simple demande.',
        },
      ],
    },
    {
      slug: 'cgv',
      title: `Conditions générales de vente - ${profile.legalName}`,
      metaDescription: `Conditions générales de vente (CGV) de ${profile.legalName}.`,
      sections: [
        {
          heading: 'Identification du vendeur et facturation',
          body: `Les ventes sont conclues avec ${name}, domicilié ${addr} (SIREN ${profile.siren ?? '—'}, TVA ${vatLine}). ${debitsNote}`,
        },
        {
          heading: 'Droit de rétractation en 1 clic (art. L. 221-21 C. conso)',
          body: 'Conformément à la directive UE 2023/2673 applicable depuis le 19 juin 2026, le consommateur dispose d un délai de 14 jours à compter de la réception du bien ou de la conclusion du contrat de service/abonnement pour exercer son droit de rétractation en 1 clic depuis le bouton dédié en pied de page ou dans son espace client, avec accusé de réception immédiat sur support durable.',
        },
      ],
    },
    {
      slug: 'politique-confidentialite',
      title: `Politique de confidentialité - ${profile.legalName}`,
      metaDescription: `Politique de protection des données personnelles RGPD de ${profile.legalName}.`,
      sections: [
        {
          heading: 'Responsable de traitement et DPO',
          body: `Responsable de traitement : ${profile.legalName}, ${addr}. Délégué à la protection des données (DPO) : ${profile.dpoName ?? profile.legalName} (${profile.dpoEmail ?? profile.email ?? '—'}).`,
        },
        {
          heading: 'Vos droits RGPD',
          body: 'Vous disposez des droits d accès, de rectification, de portabilité et d effacement de vos données. Les pièces comptables et factures sont conservées 10 ans conformément aux obligations légales françaises.',
        },
      ],
    },
    {
      slug: 'retractation',
      title: `Droit de rétractation - ${profile.legalName}`,
      metaDescription: `Exercice du droit de rétractation en 1 clic auprès de ${profile.legalName}.`,
      sections: [
        {
          heading: 'Exercer votre rétractation en 1 clic',
          body: `Dans un délai de 14 jours calendaires, utilisez le bouton « Exercer mon droit de rétractation » présent dans le pied de page du site et dans le détail de vos commandes et abonnements. Un accusé de réception horodaté sur support durable vous est transmis immédiatement par ${profile.legalName}.`,
        },
      ],
    },
  ];
}
