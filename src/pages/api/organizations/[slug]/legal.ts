import { Effect } from 'effect';
import { z } from 'astro/zod';
import { LOCALES, type Locale } from '@i18n/config';
import { apiRoute } from '@/lib/effect/http';
import { jsonResponse, resolveOrgApiContext } from '@/core/tenancy/api-guard';
import { getOrgLegalProfile, upsertOrgLegalProfile } from '@/core/tenancy/legal';
import { OPERATION_NATURES, VAT_REGIMES } from '@/core/tenancy/legal.schema';
import { generateAndSaveOrgLegalPages } from '@/core/tenancy/cms';

export const prerender = false;

const legalSchema = z.object({
  legalName: z.string().trim().min(1).max(200),
  tradeName: z.string().trim().max(200).optional().nullable(),
  legalForm: z.string().trim().max(120).optional().nullable(),
  shareCapitalText: z.string().trim().max(80).optional().nullable(),
  siren: z.string().trim().max(20).optional().nullable(),
  siret: z.string().trim().max(25).optional().nullable(),
  vatNumber: z.string().trim().max(40).optional().nullable(),
  vatRegime: z.enum(VAT_REGIMES).optional(),
  vatOnDebits: z.boolean().optional(),
  defaultOperationNature: z.enum(OPERATION_NATURES).optional(),
  rcsNumber: z.string().trim().max(80).optional().nullable(),
  rcsCity: z.string().trim().max(100).optional().nullable(),
  rmNumber: z.string().trim().max(80).optional().nullable(),
  apeCode: z.string().trim().max(20).optional().nullable(),
  country: z.string().trim().length(2).optional(),
  headquartersAddress: z.string().trim().max(250).optional().nullable(),
  headquartersPostcode: z.string().trim().max(20).optional().nullable(),
  headquartersCity: z.string().trim().max(120).optional().nullable(),
  email: z.string().trim().max(160).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  website: z.string().trim().max(250).optional().nullable(),
  publicationDirector: z.string().trim().max(160).optional().nullable(),
  hostName: z.string().trim().max(160).optional().nullable(),
  hostAddress: z.string().trim().max(250).optional().nullable(),
  hostPhone: z.string().trim().max(40).optional().nullable(),
  hostWebsite: z.string().trim().max(250).optional().nullable(),
  mediatorName: z.string().trim().max(200).optional().nullable(),
  mediatorAddress: z.string().trim().max(250).optional().nullable(),
  mediatorWebsite: z.string().trim().max(250).optional().nullable(),
  mediatorEmail: z.string().trim().max(160).optional().nullable(),
  dpoName: z.string().trim().max(160).optional().nullable(),
  dpoEmail: z.string().trim().max(160).optional().nullable(),
  bankIban: z.string().trim().max(64).optional().nullable(),
  bankBic: z.string().trim().max(20).optional().nullable(),
});

const generateSchema = z.object({
  locale: z.enum(LOCALES).default('fr'),
});

export const GET = apiRoute(({ params, locals }) =>
  Effect.gen(function* () {
    const ctx = yield* resolveOrgApiContext(locals.user, params.slug);
    if (ctx instanceof Response) return ctx;
    const profile = yield* getOrgLegalProfile(ctx.org.id);
    return jsonResponse({ profile });
  }),
);

export const PUT = apiRoute(({ params, request, locals }) =>
  Effect.gen(function* () {
    const ctx = yield* resolveOrgApiContext(locals.user, params.slug);
    if (ctx instanceof Response) return ctx;
    const body = yield* Effect.tryPromise(() => request.json() as Promise<unknown>).pipe(Effect.orElseSucceed(() => ({})));
    const parsed = legalSchema.safeParse(body);
    if (!parsed.success) return jsonResponse({ error: 'INVALID_INPUT', issues: parsed.error.issues }, 400);
    const profile = yield* upsertOrgLegalProfile({
      ...parsed.data,
      organizationId: ctx.org.id,
      actorUserId: ctx.userId,
    });
    return jsonResponse({ ok: true, profile });
  }),
);

export const POST = apiRoute(({ params, request, locals }) =>
  Effect.gen(function* () {
    const ctx = yield* resolveOrgApiContext(locals.user, params.slug);
    if (ctx instanceof Response) return ctx;
    const body = yield* Effect.tryPromise(() => request.json() as Promise<unknown>).pipe(Effect.orElseSucceed(() => ({})));
    const parsed = generateSchema.safeParse(body);
    const locale: Locale = parsed.success ? parsed.data.locale : 'fr';
    const pages = yield* generateAndSaveOrgLegalPages(ctx.org.id, locale, ctx.userId);
    return jsonResponse({ ok: true, count: pages.length, pages }, 201);
  }),
);
