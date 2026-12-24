import { Effect } from 'effect';
import { z } from 'astro/zod';
import { LOCALES } from '@i18n/config';
import { apiRoute } from '@/lib/effect/http';
import { jsonResponse, resolveOrgApiContext } from '@/core/tenancy/api-guard';
import {
  getOrgActiveTheme,
  getOrgConsentSettings,
  getOrgSiteSettings,
  listOrgNavigation,
  listOrgPages,
  upsertOrgConsentSettings,
  upsertOrgNavigationMenuItem,
  upsertOrgPage,
  upsertOrgSiteSettings,
  upsertOrgTheme,
} from '@/core/tenancy/cms';

export const prerender = false;

const cmsPostSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('site_settings'),
    locale: z.enum(LOCALES).default('fr'),
    siteName: z.string().trim().min(1).max(160),
    siteSlogan: z.string().trim().max(250).optional().nullable(),
    siteDescription: z.string().trim().max(1000).optional().nullable(),
  }),
  z.object({
    kind: z.literal('theme'),
    name: z.string().trim().min(1).max(80).default('default'),
    primaryColor: z.string().trim().max(32).optional(),
    secondaryColor: z.string().trim().max(32).optional(),
    accentColor: z.string().trim().max(32).optional(),
  }),
  z.object({
    kind: z.literal('consent'),
    locale: z.enum(LOCALES).default('fr'),
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().min(1).max(1000),
    privacyPolicyUrl: z.string().trim().max(250).optional().nullable(),
  }),
  z.object({
    kind: z.literal('nav_item'),
    locale: z.enum(LOCALES).default('fr'),
    menuName: z.string().trim().min(1).max(60).default('header'),
    label: z.string().trim().min(1).max(100),
    url: z.string().trim().min(1).max(300),
    sortOrder: z.number().int().min(0).max(999).optional(),
  }),
  z.object({
    kind: z.literal('page'),
    locale: z.enum(LOCALES).default('fr'),
    slug: z.string().trim().min(1).max(120),
    title: z.string().trim().min(1).max(200),
    body: z.string().trim().min(1).max(20000),
    isPublished: z.boolean().default(true),
  }),
]);

export const GET = apiRoute(({ params, request, locals }) =>
  Effect.gen(function* () {
    const ctx = yield* resolveOrgApiContext(locals.user, params.slug, { page: ['read'] });
    if (ctx instanceof Response) return ctx;
    const locale = new URL(request.url).searchParams.get('locale') ?? 'fr';
    const scope = { organizationId: ctx.org.id };
    const [site, theme, consent, navigation, orgPages] = yield* Effect.all([
      getOrgSiteSettings(scope, locale),
      getOrgActiveTheme(scope),
      getOrgConsentSettings(scope, locale),
      listOrgNavigation(scope, locale),
      listOrgPages(scope, locale),
    ]);
    return jsonResponse({ site, theme, consent, navigation, pages: orgPages });
  }),
);

export const POST = apiRoute(({ params, request, locals }) =>
  Effect.gen(function* () {
    const ctx = yield* resolveOrgApiContext(locals.user, params.slug, { page: ['update'] });
    if (ctx instanceof Response) return ctx;
    const body = yield* Effect.tryPromise(() => request.json() as Promise<unknown>).pipe(Effect.orElseSucceed(() => ({})));
    const parsed = cmsPostSchema.safeParse(body);
    if (!parsed.success) return jsonResponse({ error: 'INVALID_INPUT', issues: parsed.error.issues }, 400);
    const d = parsed.data;
    if (d.kind === 'site_settings') {
      const site = yield* upsertOrgSiteSettings({ ...d, organizationId: ctx.org.id, actorUserId: ctx.userId });
      return jsonResponse({ ok: true, site });
    }
    if (d.kind === 'theme') {
      const theme = yield* upsertOrgTheme({ ...d, organizationId: ctx.org.id, actorUserId: ctx.userId });
      return jsonResponse({ ok: true, theme });
    }
    if (d.kind === 'consent') {
      const consent = yield* upsertOrgConsentSettings({ ...d, organizationId: ctx.org.id, actorUserId: ctx.userId });
      return jsonResponse({ ok: true, consent });
    }
    if (d.kind === 'nav_item') {
      const nav = yield* upsertOrgNavigationMenuItem({ ...d, organizationId: ctx.org.id, actorUserId: ctx.userId });
      return jsonResponse({ ok: true, ...nav }, 201);
    }
    const page = yield* upsertOrgPage({
      organizationId: ctx.org.id,
      locale: d.locale,
      slug: d.slug,
      title: d.title,
      isPublished: d.isPublished,
      sections: [{ heading: d.title, body: d.body }],
      actorUserId: ctx.userId,
    });
    return jsonResponse({ ok: true, page }, 201);
  }),
);
