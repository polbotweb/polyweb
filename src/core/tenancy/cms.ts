/**
 * Services Effect du CMS cloisonné par organisation / site (Phase 0B, D5).
 *
 * Prêt-à-porter sur mesure :
 * - organizationId = null -> site plateforme (rétrocompatibilité 100 % préservée) ;
 * - organizationId = string -> site autonome de l'organisation (pages, site_settings,
 *   navigation_menus, theme_settings, consent_settings), avec repli optionnel sur la plateforme.
 */
import { Effect } from 'effect';
import { and, asc, eq, isNull } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { getDrizzle } from '@/database/drizzle';
import {
  consentSettings,
  navigationItems,
  navigationMenus,
  pages,
  pageSections,
  siteSettings,
  themeSettings,
} from '@/database/schemas';
import { tenantScopeFilter } from './scope';
import { generateLegalPageTemplates, getOrgLegalProfile } from './legal';
import type { Locale as SupportedLocale } from '@i18n/config';
import { dbTry } from '@/lib/effect/run';
import { logAuditEventEffect } from '@/lib/audit';
import { NotFoundError, ValidationError } from '@/lib/effect/errors';

export interface CmsTenantScope {
  readonly organizationId: string | null;
  readonly siteId?: string | null;
}

function siteCond(col: PgColumn, siteId?: string | null) {
  return siteId ? eq(col, siteId) : isNull(col);
}

// ─── Site Settings ───────────────────────────────────────────────────────────

export const getOrgSiteSettings = (scope: CmsTenantScope, locale: string) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const [row] = yield* dbTry('tenancy.cms.getSiteSettings', () =>
      db
        .select()
        .from(siteSettings)
        .where(tenantScopeFilter(siteSettings.organizationId, scope.organizationId, siteCond(siteSettings.siteId, scope.siteId), eq(siteSettings.locale, locale))),
    );
    return row ?? null;
  });

export const upsertOrgSiteSettings = (input: {
  readonly organizationId: string;
  readonly siteId?: string | null;
  readonly locale: string;
  readonly siteName: string;
  readonly siteDescription?: string | null;
  readonly siteSlogan?: string | null;
  readonly metaTitle?: string | null;
  readonly metaDescription?: string | null;
  readonly headerCtaText?: string | null;
  readonly headerCtaUrl?: string | null;
  readonly actorUserId?: string | null;
}) =>
  Effect.gen(function* () {
    const siteName = input.siteName.trim();
    if (!siteName) {
      return yield* Effect.fail(new ValidationError({ issues: [{ path: 'siteName', message: 'Le nom du site est requis' }] }));
    }
    const db = getDrizzle();
    const existing = yield* getOrgSiteSettings({ organizationId: input.organizationId, siteId: input.siteId ?? null }, input.locale);
    const now = new Date();
    const row = existing
      ? (
          yield* dbTry('tenancy.cms.updateSiteSettings', () =>
            db
              .update(siteSettings)
              .set({
                siteName,
                siteDescription: input.siteDescription ?? existing.siteDescription,
                siteSlogan: input.siteSlogan ?? existing.siteSlogan,
                metaTitle: input.metaTitle ?? existing.metaTitle,
                metaDescription: input.metaDescription ?? existing.metaDescription,
                headerCtaText: input.headerCtaText ?? existing.headerCtaText,
                headerCtaUrl: input.headerCtaUrl ?? existing.headerCtaUrl,
                updatedAt: now,
              })
              .where(eq(siteSettings.id, existing.id))
              .returning(),
          )
        )[0]!
      : (
          yield* dbTry('tenancy.cms.insertSiteSettings', () =>
            db
              .insert(siteSettings)
              .values({
                organizationId: input.organizationId,
                siteId: input.siteId ?? null,
                locale: input.locale,
                siteName,
                siteDescription: input.siteDescription ?? null,
                siteSlogan: input.siteSlogan ?? null,
                metaTitle: input.metaTitle ?? siteName,
                metaDescription: input.metaDescription ?? input.siteDescription ?? null,
                headerCtaText: input.headerCtaText ?? null,
                headerCtaUrl: input.headerCtaUrl ?? null,
              })
              .returning(),
          )
        )[0]!;

    yield* logAuditEventEffect({
      userId: input.actorUserId ?? null,
      organizationId: input.organizationId,
      module: 'tenancy',
      action: 'tenancy.cms.site_settings_upsert',
      resource: 'site_settings',
      resourceId: row.id,
      metadata: { locale: input.locale, siteName },
    });
    return row;
  });

// ─── Theme Settings ──────────────────────────────────────────────────────────

export const getOrgActiveTheme = (scope: CmsTenantScope) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const [row] = yield* dbTry('tenancy.cms.getActiveTheme', () =>
      db
        .select()
        .from(themeSettings)
        .where(
          tenantScopeFilter(
            themeSettings.organizationId,
            scope.organizationId,
            siteCond(themeSettings.siteId, scope.siteId),
            eq(themeSettings.isActive, true),
          ),
        ),
    );
    return row ?? null;
  });

export const upsertOrgTheme = (input: {
  readonly organizationId: string;
  readonly siteId?: string | null;
  readonly name: string;
  readonly primaryColor?: string | null;
  readonly secondaryColor?: string | null;
  readonly accentColor?: string | null;
  readonly fontHeading?: string | null;
  readonly fontBody?: string | null;
  readonly borderRadius?: string | null;
  readonly isActive?: boolean;
  readonly actorUserId?: string | null;
}) =>
  Effect.gen(function* () {
    const name = input.name.trim() || 'default';
    const db = getDrizzle();
    const [existing] = yield* dbTry('tenancy.cms.findTheme', () =>
      db
        .select()
        .from(themeSettings)
        .where(
          tenantScopeFilter(
            themeSettings.organizationId,
            input.organizationId,
            siteCond(themeSettings.siteId, input.siteId),
            eq(themeSettings.name, name),
          ),
        ),
    );
    if (input.isActive !== false) {
      yield* dbTry('tenancy.cms.deactivateThemes', () =>
        db
          .update(themeSettings)
          .set({ isActive: false })
          .where(
            tenantScopeFilter(
              themeSettings.organizationId,
              input.organizationId,
              siteCond(themeSettings.siteId, input.siteId),
              eq(themeSettings.isActive, true),
            ),
          ),
      );
    }
    const now = new Date();
    const row = existing
      ? (
          yield* dbTry('tenancy.cms.updateTheme', () =>
            db
              .update(themeSettings)
              .set({
                primaryColor: input.primaryColor ?? existing.primaryColor,
                secondaryColor: input.secondaryColor ?? existing.secondaryColor,
                accentColor: input.accentColor ?? existing.accentColor,
                fontHeading: input.fontHeading ?? existing.fontHeading,
                fontBody: input.fontBody ?? existing.fontBody,
                borderRadius: input.borderRadius ?? existing.borderRadius,
                isActive: input.isActive ?? true,
                updatedAt: now,
              })
              .where(eq(themeSettings.id, existing.id))
              .returning(),
          )
        )[0]!
      : (
          yield* dbTry('tenancy.cms.insertTheme', () =>
            db
              .insert(themeSettings)
              .values({
                organizationId: input.organizationId,
                siteId: input.siteId ?? null,
                name,
                primaryColor: input.primaryColor ?? '#1d4ed8',
                secondaryColor: input.secondaryColor ?? '#0f172a',
                accentColor: input.accentColor ?? '#f59e0b',
                fontHeading: input.fontHeading ?? null,
                fontBody: input.fontBody ?? null,
                borderRadius: input.borderRadius ?? '0.5rem',
                isActive: input.isActive ?? true,
              })
              .returning(),
          )
        )[0]!;

    yield* logAuditEventEffect({
      userId: input.actorUserId ?? null,
      organizationId: input.organizationId,
      module: 'tenancy',
      action: 'tenancy.cms.theme_upsert',
      resource: 'theme_settings',
      resourceId: row.id,
      metadata: { name, primaryColor: row.primaryColor },
    });
    return row;
  });

// ─── Consent Settings ────────────────────────────────────────────────────────

export const getOrgConsentSettings = (scope: CmsTenantScope, locale: string) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const [row] = yield* dbTry('tenancy.cms.getConsent', () =>
      db
        .select()
        .from(consentSettings)
        .where(
          tenantScopeFilter(
            consentSettings.organizationId,
            scope.organizationId,
            siteCond(consentSettings.siteId, scope.siteId),
            eq(consentSettings.locale, locale),
          ),
        ),
    );
    return row ?? null;
  });

export const upsertOrgConsentSettings = (input: {
  readonly organizationId: string;
  readonly siteId?: string | null;
  readonly locale: string;
  readonly title: string;
  readonly description: string;
  readonly acceptAll?: string;
  readonly rejectAll?: string;
  readonly customize?: string;
  readonly savePreferences?: string;
  readonly privacyPolicyLabel?: string;
  readonly privacyPolicyUrl?: string | null;
  readonly isActive?: boolean;
  readonly actorUserId?: string | null;
}) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const existing = yield* getOrgConsentSettings({ organizationId: input.organizationId, siteId: input.siteId ?? null }, input.locale);
    const now = new Date();
    const row = existing
      ? (
          yield* dbTry('tenancy.cms.updateConsent', () =>
            db
              .update(consentSettings)
              .set({
                title: input.title.trim(),
                description: input.description.trim(),
                acceptAll: input.acceptAll?.trim() || existing.acceptAll,
                rejectAll: input.rejectAll?.trim() || existing.rejectAll,
                customize: input.customize?.trim() || existing.customize,
                savePreferences: input.savePreferences?.trim() || existing.savePreferences,
                privacyPolicyLabel: input.privacyPolicyLabel?.trim() || existing.privacyPolicyLabel,
                privacyPolicyUrl: input.privacyPolicyUrl !== undefined ? input.privacyPolicyUrl : existing.privacyPolicyUrl,
                isActive: input.isActive ?? existing.isActive,
                updatedAt: now,
              })
              .where(eq(consentSettings.id, existing.id))
              .returning(),
          )
        )[0]!
      : (
          yield* dbTry('tenancy.cms.insertConsent', () =>
            db
              .insert(consentSettings)
              .values({
                organizationId: input.organizationId,
                siteId: input.siteId ?? null,
                locale: input.locale,
                title: input.title.trim(),
                description: input.description.trim(),
                acceptAll: input.acceptAll?.trim() || 'Tout accepter',
                rejectAll: input.rejectAll?.trim() || 'Tout refuser',
                customize: input.customize?.trim() || 'Personnaliser',
                savePreferences: input.savePreferences?.trim() || 'Enregistrer',
                necessaryLabel: 'Cookies essentiels',
                necessaryDescription: 'Nécessaires au bon fonctionnement du site.',
                analyticsLabel: 'Mesure d audience',
                analyticsDescription: 'Aide à améliorer le service.',
                marketingLabel: 'Marketing',
                marketingDescription: 'Contenus personnalisés.',
                privacyPolicyLabel: input.privacyPolicyLabel?.trim() || 'Politique de confidentialité',
                privacyPolicyUrl: input.privacyPolicyUrl ?? null,
                isActive: input.isActive ?? true,
              })
              .returning(),
          )
        )[0]!;

    yield* logAuditEventEffect({
      userId: input.actorUserId ?? null,
      organizationId: input.organizationId,
      module: 'tenancy',
      action: 'tenancy.cms.consent_upsert',
      resource: 'consent_settings',
      resourceId: row.id,
      metadata: { locale: input.locale },
    });
    return row;
  });

// ─── Navigation Menus ────────────────────────────────────────────────────────

export const listOrgNavigation = (scope: CmsTenantScope, locale: string) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const menus = yield* dbTry('tenancy.cms.listNavMenus', () =>
      db
        .select()
        .from(navigationMenus)
        .where(tenantScopeFilter(navigationMenus.organizationId, scope.organizationId, siteCond(navigationMenus.siteId, scope.siteId)))
        .orderBy(asc(navigationMenus.name)),
    );
    const result = [];
    for (const menu of menus) {
      const items = yield* dbTry('tenancy.cms.listNavItems', () =>
        db
          .select()
          .from(navigationItems)
          .where(and(eq(navigationItems.menuId, menu.id), eq(navigationItems.locale, locale)))
          .orderBy(asc(navigationItems.sortOrder)),
      );
      result.push({ ...menu, items });
    }
    return result;
  });

export const upsertOrgNavigationMenuItem = (input: {
  readonly organizationId: string;
  readonly siteId?: string | null;
  readonly menuName: string;
  readonly locale: string;
  readonly label: string;
  readonly url: string;
  readonly sortOrder?: number;
  readonly actorUserId?: string | null;
}) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const [existingMenu] = yield* dbTry('tenancy.cms.findNavMenu', () =>
      db
        .select()
        .from(navigationMenus)
        .where(
          tenantScopeFilter(
            navigationMenus.organizationId,
            input.organizationId,
            siteCond(navigationMenus.siteId, input.siteId),
            eq(navigationMenus.name, input.menuName),
          ),
        ),
    );
    const menu =
      existingMenu ??
      (
        yield* dbTry('tenancy.cms.insertNavMenu', () =>
          db
            .insert(navigationMenus)
            .values({
              organizationId: input.organizationId,
              siteId: input.siteId ?? null,
              name: input.menuName,
              displayLabel: input.menuName,
              isVisible: true,
            })
            .returning(),
        )
      )[0]!;

    const [item] = yield* dbTry('tenancy.cms.insertNavItem', () =>
      db
        .insert(navigationItems)
        .values({
          menuId: menu.id,
          locale: input.locale,
          label: input.label.trim(),
          url: input.url.trim(),
          sortOrder: input.sortOrder ?? 0,
          isActive: true,
        })
        .returning(),
    );

    yield* logAuditEventEffect({
      userId: input.actorUserId ?? null,
      organizationId: input.organizationId,
      module: 'tenancy',
      action: 'tenancy.cms.nav_item_create',
      resource: 'navigation_item',
      resourceId: item!.id,
      metadata: { menuName: input.menuName, label: item!.label, url: item!.url },
    });
    return { menu, item: item! };
  });

// ─── Pages & 1-Click Legal Pages Generator ──────────────────────────────────

export const listOrgPages = (scope: CmsTenantScope, locale?: string) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    return yield* dbTry('tenancy.cms.listPages', () =>
      db
        .select()
        .from(pages)
        .where(
          tenantScopeFilter(
            pages.organizationId,
            scope.organizationId,
            siteCond(pages.siteId, scope.siteId),
            isNull(pages.deletedAt),
            locale ? eq(pages.locale, locale) : undefined,
          ),
        )
        .orderBy(asc(pages.sortOrder), asc(pages.slug)),
    );
  });

export const getOrgPublishedPage = (scope: CmsTenantScope, locale: string, slug: string) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const [page] = yield* dbTry('tenancy.cms.getPage', () =>
      db
        .select()
        .from(pages)
        .where(
          tenantScopeFilter(
            pages.organizationId,
            scope.organizationId,
            siteCond(pages.siteId, scope.siteId),
            eq(pages.locale, locale),
            eq(pages.slug, slug),
            eq(pages.isPublished, true),
            isNull(pages.deletedAt),
          ),
        ),
    );
    if (!page) return null;
    const sections = yield* dbTry('tenancy.cms.getPageSections', () =>
      db
        .select()
        .from(pageSections)
        .where(and(eq(pageSections.pageId, page.id), eq(pageSections.isVisible, true)))
        .orderBy(asc(pageSections.sortOrder)),
    );
    return { ...page, sections };
  });

export const upsertOrgPage = (input: {
  readonly organizationId: string;
  readonly siteId?: string | null;
  readonly locale: string;
  readonly slug: string;
  readonly title: string;
  readonly metaDescription?: string | null;
  readonly isPublished?: boolean;
  readonly sections?: readonly { readonly heading: string; readonly body: string }[];
  readonly actorUserId?: string | null;
}) =>
  Effect.gen(function* () {
    const slug = input.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
    const title = input.title.trim();
    if (!slug || !title) {
      return yield* Effect.fail(new ValidationError({ issues: [{ path: 'slug', message: 'Le slug et le titre sont requis' }] }));
    }
    const db = getDrizzle();
    const [existing] = yield* dbTry('tenancy.cms.findPage', () =>
      db
        .select()
        .from(pages)
        .where(
          tenantScopeFilter(
            pages.organizationId,
            input.organizationId,
            siteCond(pages.siteId, input.siteId),
            eq(pages.locale, input.locale),
            eq(pages.slug, slug),
          ),
        ),
    );
    const now = new Date();
    const isPublished = input.isPublished ?? true;
    const page = existing
      ? (
          yield* dbTry('tenancy.cms.updatePage', () =>
            db
              .update(pages)
              .set({
                title,
                metaTitle: title,
                metaDescription: input.metaDescription ?? existing.metaDescription,
                isPublished,
                publishedAt: isPublished ? existing.publishedAt ?? now : null,
                deletedAt: null,
                updatedBy: input.actorUserId ?? null,
                updatedAt: now,
              })
              .where(eq(pages.id, existing.id))
              .returning(),
          )
        )[0]!
      : (
          yield* dbTry('tenancy.cms.insertPage', () =>
            db
              .insert(pages)
              .values({
                organizationId: input.organizationId,
                siteId: input.siteId ?? null,
                locale: input.locale,
                slug,
                title,
                metaTitle: title,
                metaDescription: input.metaDescription ?? null,
                isPublished,
                publishedAt: isPublished ? now : null,
                updatedBy: input.actorUserId ?? null,
              })
              .returning(),
          )
        )[0]!;

    if (input.sections && input.sections.length > 0) {
      yield* dbTry('tenancy.cms.clearSections', () => db.delete(pageSections).where(eq(pageSections.pageId, page.id)));
      for (let i = 0; i < input.sections.length; i++) {
        const s = input.sections[i]!;
        yield* dbTry('tenancy.cms.insertSection', () =>
          db.insert(pageSections).values({
            pageId: page.id,
            type: 'rich_text',
            content: { heading: s.heading, body: s.body },
            sortOrder: i,
            isVisible: true,
            updatedBy: input.actorUserId ?? null,
          }),
        );
      }
    }

    yield* logAuditEventEffect({
      userId: input.actorUserId ?? null,
      organizationId: input.organizationId,
      module: 'tenancy',
      action: 'tenancy.cms.page_upsert',
      resource: 'page',
      resourceId: page.id,
      metadata: { locale: input.locale, slug, isPublished },
    });
    return page;
  });

/** Génère et publie en 1 clic les 4 pages légales de l'organisation à partir de son profil légal. */
export const generateAndSaveOrgLegalPages = (
  organizationId: string,
  locale: SupportedLocale,
  actorUserId?: string | null,
  siteId?: string | null,
) =>
  Effect.gen(function* () {
    const profile = yield* getOrgLegalProfile(organizationId);
    if (!profile) {
      return yield* Effect.fail(new NotFoundError({ entity: 'org_legal_profile', id: organizationId }));
    }
    const templates = generateLegalPageTemplates(profile, locale);
    const saved = [];
    for (const tpl of templates) {
      const page = yield* upsertOrgPage({
        organizationId,
        siteId: siteId ?? null,
        locale,
        slug: tpl.slug,
        title: tpl.title,
        metaDescription: tpl.metaDescription,
        isPublished: true,
        sections: tpl.sections,
        actorUserId,
      });
      saved.push(page);
    }
    return saved;
  });
