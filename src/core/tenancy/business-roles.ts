/**
 * Préréglages de rôles métier par secteur d'organisation (Phase 0B).
 *
 * Prêt-à-porter sur mesure : chaque organisation (commerce, mairie/collectivité, association,
 * artisan, ou général) peut installer en 1 clic des rôles métier pré-configurés dans
 * `organization_role`, puis personnaliser librement leurs permissions.
 */
import { Effect } from 'effect';
import { and, eq } from 'drizzle-orm';
import { getDrizzle } from '@/database/drizzle';
import { organizationRole } from '@/database/schemas/auth.schema';
import { statement } from '@/lib/permissions';
import { dbTry } from '@/lib/effect/run';
import { logAuditEventEffect } from '@/lib/audit';
import { NotFoundError, ValidationError } from '@/lib/effect/errors';
import type { Locale as SupportedLocale } from '@i18n/config';

export const BUSINESS_ROLE_SECTORS = ['commerce', 'mairie', 'association', 'artisan', 'general'] as const;
export type BusinessRoleSector = (typeof BUSINESS_ROLE_SECTORS)[number];

export interface BusinessRolePreset {
  readonly key: string;
  readonly sector: BusinessRoleSector;
  readonly roleSlug: string;
  readonly labels: Record<SupportedLocale, string>;
  readonly descriptions: Record<SupportedLocale, string>;
  readonly permissions: Readonly<Record<string, readonly string[]>>;
}

export const BUSINESS_ROLE_PRESETS: readonly BusinessRolePreset[] = [
  // ── Commerce & Boutique ──
  {
    key: 'commerce.vendeur',
    sector: 'commerce',
    roleSlug: 'vendeur-boutique',
    labels: {
      fr: 'Vendeur boutique',
      en: 'Shop sales associate',
      es: 'Vendedor de tienda',
      ar: 'بائع المتجر',
    },
    descriptions: {
      fr: 'Gère le catalogue boutique, les commandes clients, les retours et le suivi CRM.',
      en: 'Manages the shop catalog, customer orders, returns, and CRM follow-up.',
      es: 'Gestiona el catálogo de tienda, pedidos de clientes, devoluciones y seguimiento CRM.',
      ar: 'يدير كتالوج المتجر وطلبات العملاء والمرتجعات ومتابعة CRM.',
    },
    permissions: {
      shop: ['create', 'read', 'update', 'publish'],
      sales: ['create', 'read', 'update'],
      crm: ['create', 'read', 'update'],
      logistics: ['read'],
      media: ['upload', 'read'],
    },
  },
  {
    key: 'commerce.logisticien',
    sector: 'commerce',
    roleSlug: 'logisticien',
    labels: {
      fr: 'Logisticien / Préparateur',
      en: 'Logistics & fulfillment specialist',
      es: 'Especialista en logística',
      ar: 'مسؤول اللوجستيات والتجهيز',
    },
    descriptions: {
      fr: 'Gère les entrepôts, les stocks, les expéditions et les retours (RMA).',
      en: 'Manages warehouses, inventory, shipments, and customer returns (RMA).',
      es: 'Gestiona almacenes, existencias, envíos y devoluciones (RMA).',
      ar: 'يدير المستودعات والمخزون والشحنات ومرتجعات العملاء.',
    },
    permissions: {
      logistics: ['create', 'read', 'update', 'export'],
      shop: ['read', 'update'],
      purchasing: ['read'],
    },
  },
  {
    key: 'commerce.responsable_ecommerce',
    sector: 'commerce',
    roleSlug: 'responsable-ecommerce',
    labels: {
      fr: 'Responsable e-commerce',
      en: 'E-commerce manager',
      es: 'Responsable de comercio electrónico',
      ar: 'مدير التجارة الإلكترونية',
    },
    descriptions: {
      fr: 'Pilote la boutique, les abonnements, les remboursements, le CMS et les exports.',
      en: 'Oversees the shop, subscriptions, refunds, CMS pages, and exports.',
      es: 'Dirige la tienda, suscripciones, reembolsos, páginas CMS y exportaciones.',
      ar: 'يشرف على المتجر والاشتراكات والاستردادات وصفحات الموقع والتصدير.',
    },
    permissions: {
      shop: ['create', 'read', 'update', 'delete', 'publish', 'export'],
      subscriptions: ['create', 'read', 'update', 'export'],
      sales: ['create', 'read', 'update', 'issue', 'payment', 'export'],
      logistics: ['create', 'read', 'update', 'export'],
      payment: ['read', 'refund'],
      page: ['create', 'read', 'update', 'publish'],
      navigation: ['read', 'update'],
      media: ['upload', 'read', 'delete'],
    },
  },
  // ── Mairie & Collectivité ──
  {
    key: 'mairie.accueil_citoyen',
    sector: 'mairie',
    roleSlug: 'agent-accueil-citoyen',
    labels: {
      fr: 'Agent accueil citoyen',
      en: 'Citizen services officer',
      es: 'Agente de atención ciudadana',
      ar: 'موظف استقبال المواطنين',
    },
    descriptions: {
      fr: 'Traite les réservations municipales, les formulaires citoyens et les annonces.',
      en: 'Handles municipal bookings, citizen forms, and community announcements.',
      es: 'Gestiona reservas municipales, formularios ciudadanos y avisos.',
      ar: 'يعالج الحجوزات البلدية ونماذج المواطنين والإعلانات.',
    },
    permissions: {
      bookings: ['create', 'read', 'update', 'export'],
      form: ['read', 'update'],
      formSubmission: ['read', 'export'],
      service: ['read', 'update'],
      forums: ['read', 'moderate'],
    },
  },
  {
    key: 'mairie.culture_evenements',
    sector: 'mairie',
    roleSlug: 'responsable-culture-evenements',
    labels: {
      fr: 'Responsable culture et événements',
      en: 'Culture & events coordinator',
      es: 'Coordinador de cultura y eventos',
      ar: 'منسق الثقافة والفعاليات',
    },
    descriptions: {
      fr: 'Publie l agenda municipal, les articles, les pages locales et la médiathèque.',
      en: 'Publishes the municipal agenda, news articles, local pages, and media library.',
      es: 'Publica la agenda municipal, artículos, páginas locales y mediateca.',
      ar: 'ينشر الأجندة البلدية والمقالات والصفحات المحلية ومكتبة الوسائط.',
    },
    permissions: {
      events: ['create', 'read', 'update', 'delete', 'publish', 'export'],
      blog: ['create', 'read', 'update', 'publish'],
      page: ['create', 'read', 'update', 'publish'],
      navigation: ['read', 'update'],
      media: ['upload', 'read', 'delete'],
    },
  },
  {
    key: 'mairie.finances_publiques',
    sector: 'mairie',
    roleSlug: 'gestionnaire-finances-publiques',
    labels: {
      fr: 'Gestionnaire finances publiques',
      en: 'Public finance manager',
      es: 'Gestor de finanzas públicas',
      ar: 'مدير المالية العامة',
    },
    descriptions: {
      fr: 'Supervise les achats publics, la facturation, la comptabilité et le suivi bancaire.',
      en: 'Supervises public procurement, invoicing, accounting, and bank reconciliation.',
      es: 'Supervisa compras públicas, facturación, contabilidad y conciliación bancaria.',
      ar: 'يشرف على المشتريات العامة والفوترة والمحاسبة والمطابقة البنكية.',
    },
    permissions: {
      purchasing: ['create', 'read', 'update', 'send', 'approve', 'invoice', 'payment', 'export'],
      sales: ['read', 'issue', 'payment', 'export'],
      accounting: ['read', 'manage', 'post', 'close', 'export'],
      banking: ['read', 'import', 'reconcile', 'approve', 'export'],
      einvoicing: ['read', 'create', 'emit', 'export'],
      audit: ['read', 'export'],
    },
  },
  // ── Association ──
  {
    key: 'association.tresorier',
    sector: 'association',
    roleSlug: 'tresorier',
    labels: {
      fr: 'Trésorier',
      en: 'Treasurer',
      es: 'Tesorero',
      ar: 'أمين الصندوق',
    },
    descriptions: {
      fr: 'Gère les cotisations, la comptabilité associative, les achats et le rapprochement bancaire.',
      en: 'Manages membership dues, association accounting, expenses, and bank reconciliation.',
      es: 'Gestiona cuotas, contabilidad asociativa, gastos y conciliación bancaria.',
      ar: 'يدير الاشتراكات ومحاسبة الجمعية والمشتريات والمطابقة البنكية.',
    },
    permissions: {
      subscriptions: ['create', 'read', 'update', 'export'],
      sales: ['create', 'read', 'update', 'issue', 'payment', 'export'],
      purchasing: ['create', 'read', 'update', 'invoice', 'payment', 'export'],
      accounting: ['read', 'manage', 'export'],
      banking: ['read', 'import', 'reconcile', 'export'],
    },
  },
  {
    key: 'association.secretaire',
    sector: 'association',
    roleSlug: 'secretaire-general',
    labels: {
      fr: 'Secrétaire général',
      en: 'General secretary',
      es: 'Secretario general',
      ar: 'الأمين العام',
    },
    descriptions: {
      fr: 'Coordonne les membres, les pages d information, les événements et la communication.',
      en: 'Coordinates members, information pages, events, and communications.',
      es: 'Coordina miembros, páginas informativas, eventos y comunicación.',
      ar: 'ينسق الأعضاء والصفحات التعريفية والفعاليات والتواصل.',
    },
    permissions: {
      events: ['create', 'read', 'update', 'publish', 'export'],
      blog: ['create', 'read', 'update', 'publish'],
      page: ['create', 'read', 'update', 'publish'],
      form: ['create', 'read', 'update'],
      formSubmission: ['read', 'export'],
      crm: ['create', 'read', 'update', 'export'],
    },
  },
  {
    key: 'association.animateur',
    sector: 'association',
    roleSlug: 'animateur-benevoles',
    labels: {
      fr: 'Animateur / Coordinateur bénévoles',
      en: 'Volunteer & activity coordinator',
      es: 'Coordinador de actividades y voluntarios',
      ar: 'منسق الأنشطة والمتطوعين',
    },
    descriptions: {
      fr: 'Anime les activités, les formations, les forums et les inscriptions aux événements.',
      en: 'Runs activities, workshops, community forums, and event registrations.',
      es: 'Organiza actividades, talleres, foros comunitarios e inscripciones.',
      ar: 'ينظم الأنشطة والدورات والمنتديات والتسجيل في الفعاليات.',
    },
    permissions: {
      events: ['create', 'read', 'update', 'publish'],
      courses: ['create', 'read', 'update', 'publish'],
      bookings: ['create', 'read', 'update'],
      forums: ['create', 'read', 'update', 'moderate'],
    },
  },
  // ── Artisan & Producteur ──
  {
    key: 'artisan.atelier',
    sector: 'artisan',
    roleSlug: 'chef-atelier',
    labels: {
      fr: 'Chef d atelier / Production',
      en: 'Workshop & production lead',
      es: 'Jefe de taller y producción',
      ar: 'رئيس الورشة والإنتاج',
    },
    descriptions: {
      fr: 'Suit les commandes sur mesure, les stocks matières premières et les réservations atelier.',
      en: 'Tracks bespoke orders, raw material stock, and workshop bookings.',
      es: 'Controla pedidos a medida, existencias de materias primas y reservas de taller.',
      ar: 'يتابع الطلبات المخصصة ومخزون المواد الأولية وحجوزات الورشة.',
    },
    permissions: {
      shop: ['create', 'read', 'update', 'publish'],
      logistics: ['create', 'read', 'update'],
      bookings: ['create', 'read', 'update'],
      purchasing: ['create', 'read', 'update'],
    },
  },
  {
    key: 'artisan.commandes',
    sector: 'artisan',
    roleSlug: 'gestionnaire-commandes',
    labels: {
      fr: 'Gestionnaire commandes et livraisons',
      en: 'Orders & delivery coordinator',
      es: 'Gestor de pedidos y entregas',
      ar: 'منسق الطلبات والتسليم',
    },
    descriptions: {
      fr: 'Prépare les devis, factures clients, expéditions et demandes de rétractation.',
      en: 'Prepares quotes, customer invoices, deliveries, and withdrawal requests.',
      es: 'Prepara presupuestos, facturas, envíos y solicitudes de desistimiento.',
      ar: 'يعد عروض الأسعار وفواتير العملاء والشحنات وطلبات الانسحاب.',
    },
    permissions: {
      sales: ['create', 'read', 'update', 'issue', 'payment'],
      shop: ['read', 'update'],
      logistics: ['create', 'read', 'update'],
      crm: ['create', 'read', 'update'],
    },
  },
  // ── Transverse / Général ──
  {
    key: 'general.comptable',
    sector: 'general',
    roleSlug: 'comptable',
    labels: {
      fr: 'Comptable',
      en: 'Accountant',
      es: 'Contable',
      ar: 'محاسب',
    },
    descriptions: {
      fr: 'Accès complet à la facturation, aux achats, à la TVA, à la banque et aux exports FEC.',
      en: 'Full access to invoicing, purchasing, VAT, banking, and FEC accounting exports.',
      es: 'Acceso completo a facturación, compras, IVA, banca y exportaciones contables.',
      ar: 'وصول كامل إلى الفوترة والمشتريات والضرائب والبنك والتقارير المحاسبية.',
    },
    permissions: {
      sales: ['read', 'issue', 'payment', 'export'],
      purchasing: ['read', 'invoice', 'payment', 'export'],
      accounting: ['read', 'manage', 'export'],
      banking: ['read', 'import', 'reconcile', 'unreconcile', 'approve', 'rules', 'accounts', 'export'],
      einvoicing: ['read', 'create', 'emit', 'manage', 'export'],
      tax: ['create', 'read', 'update', 'export'],
      audit: ['read', 'export'],
    },
  },
  {
    key: 'general.commercial',
    sector: 'general',
    roleSlug: 'commercial',
    labels: {
      fr: 'Commercial',
      en: 'Sales representative',
      es: 'Comercial',
      ar: 'مندوب مبيعات',
    },
    descriptions: {
      fr: 'Gère le pipeline CRM, les devis/factures et les réservations commerciales.',
      en: 'Manages the CRM pipeline, quotes/invoices, and sales appointments.',
      es: 'Gestiona el embudo CRM, presupuestos/facturas y citas comerciales.',
      ar: 'يدير خط مبيعات CRM وعروض الأسعار والفواتير ومواعيد العملاء.',
    },
    permissions: {
      crm: ['create', 'read', 'update', 'delete', 'export'],
      sales: ['create', 'read', 'update', 'issue', 'export'],
      bookings: ['create', 'read', 'update'],
      shop: ['read'],
    },
  },
  {
    key: 'general.support',
    sector: 'general',
    roleSlug: 'agent-support',
    labels: {
      fr: 'Agent support client',
      en: 'Customer support agent',
      es: 'Agente de soporte',
      ar: 'موظف دعم العملاء',
    },
    descriptions: {
      fr: 'Consulte les commandes, traite les retours, modère les forums et répond aux formulaires.',
      en: 'Views orders, handles returns, moderates forums, and answers form submissions.',
      es: 'Consulta pedidos, gestiona devoluciones, modera foros y responde formularios.',
      ar: 'يطلع على الطلبات ويعالج المرتجعات ويشرف على المنتديات ويرد على النماذج.',
    },
    permissions: {
      shop: ['read', 'update'],
      sales: ['read'],
      crm: ['create', 'read', 'update'],
      forums: ['read', 'moderate'],
      formSubmission: ['read'],
    },
  },
] as const;

/** Valide un dictionnaire de permissions contre le registre global `statement`. */
export function validateBusinessRolePermissions(
  permissions: Readonly<Record<string, readonly string[]>>,
): { valid: boolean; invalidEntries: string[] } {
  const validStatement = statement as Record<string, readonly string[]>;
  const invalidEntries: string[] = [];
  for (const [resource, actions] of Object.entries(permissions)) {
    const allowed = validStatement[resource];
    if (!allowed) {
      invalidEntries.push(resource);
      continue;
    }
    for (const action of actions) {
      if (!allowed.includes(action)) {
        invalidEntries.push(`${resource}:${action}`);
      }
    }
  }
  return { valid: invalidEntries.length === 0, invalidEntries };
}

export function listBusinessRolePresets(sector?: BusinessRoleSector): readonly BusinessRolePreset[] {
  if (!sector) return BUSINESS_ROLE_PRESETS;
  return BUSINESS_ROLE_PRESETS.filter((p) => p.sector === sector);
}

export function getBusinessRolePreset(key: string): BusinessRolePreset | undefined {
  return BUSINESS_ROLE_PRESETS.find((p) => p.key === key);
}

/** Installe (ou met à jour) un rôle métier pré-packagé dans `organization_role`, personnalisable. */
export const installBusinessRolePreset = (input: {
  readonly organizationId: string;
  readonly presetKey: string;
  readonly customRoleSlug?: string;
  readonly customPermissions?: Readonly<Record<string, readonly string[]>>;
  readonly actorUserId?: string | null;
}) =>
  Effect.gen(function* () {
    const preset = getBusinessRolePreset(input.presetKey);
    if (!preset) {
      return yield* Effect.fail(new NotFoundError({ entity: 'business_role_preset', id: input.presetKey }));
    }
    const roleSlug = (input.customRoleSlug?.trim() || preset.roleSlug).toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
    const perms = input.customPermissions ?? preset.permissions;
    const check = validateBusinessRolePermissions(perms);
    if (!check.valid) {
      return yield* Effect.fail(
        new ValidationError({ issues: [{ path: 'permissions', message: `Permissions invalides : ${check.invalidEntries.join(', ')}` }] }),
      );
    }
    const permissionJson = JSON.stringify(perms);
    const db = getDrizzle();
    const [existing] = yield* dbTry('tenancy.roles.15', () =>
      db
        .select()
        .from(organizationRole)
        .where(and(eq(organizationRole.organizationId, input.organizationId), eq(organizationRole.role, roleSlug))),
    );
    const now = new Date();
    const row = existing
      ? (
          yield* dbTry('tenancy.roles.16', () =>
            db
              .update(organizationRole)
              .set({ permission: permissionJson, updatedAt: now })
              .where(eq(organizationRole.id, existing.id))
              .returning(),
          )
        )[0]!
      : (
          yield* dbTry('tenancy.roles.17', () =>
            db
              .insert(organizationRole)
              .values({
                id: crypto.randomUUID(),
                organizationId: input.organizationId,
                role: roleSlug,
                permission: permissionJson,
                createdAt: now,
                updatedAt: now,
              })
              .returning(),
          )
        )[0]!;

    yield* logAuditEventEffect({
      userId: input.actorUserId ?? null,
      organizationId: input.organizationId,
      module: 'tenancy',
      action: 'tenancy.role_preset.install',
      resource: 'organization_role',
      resourceId: row.id,
      metadata: { presetKey: preset.key, roleSlug, sector: preset.sector },
    });
    return row;
  });

/** Installe tout le pack de rôles d'un secteur pour une organisation (idempotent). */
export const installSectorRolePack = (
  organizationId: string,
  sector: BusinessRoleSector,
  actorUserId?: string | null,
) =>
  Effect.gen(function* () {
    const presets = listBusinessRolePresets(sector);
    const installed = [];
    for (const preset of presets) {
      const row = yield* installBusinessRolePreset({
        organizationId,
        presetKey: preset.key,
        actorUserId,
      });
      installed.push(row);
    }
    return installed;
  });
