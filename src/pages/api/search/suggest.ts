/**
 * GET /api/search/suggest?q=&locale= — suggestions publiques (titres de documents publiés du site
 * courant), 6 au plus. Limité à 120 / minute / IP ; cache public 60 s. Aucune donnée admin.
 */
import { Effect } from 'effect';
import { apiRoute, json } from '@/lib/effect/http';
import { RateLimitedError } from '@/lib/effect/errors';
import { checkRateLimitEffect } from '@/lib/rate-limit';
import { DEFAULT_SITE_ID } from '@database/schemas/content.schema';
import { isValidLocale } from '@i18n/utils';
import { publicSearch } from '@/lib/search/public';

export const prerender = false;
export const GET = apiRoute(({ url, locals, clientAddress }) =>
  Effect.gen(function* () {
    const rl = yield* checkRateLimitEffect(`search:suggest:${clientAddress}`, { window: 60, max: 120 });
    if (!rl.allowed) return yield* new RateLimitedError({ retryAfterSeconds: 60 });
    const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
    const raw = url.searchParams.get('locale') ?? 'fr';
    const locale = isValidLocale(raw) ? raw : 'fr';
    if (q.length < 2) return json({ suggestions: [] });
    const site = locals.site ?? { id: DEFAULT_SITE_ID, organizationId: null };
    const result = yield* publicSearch({ site, q, locale, perPage: 6 }).pipe(Effect.orElseSucceed(() => ({ hits: [] as { title: string }[] })));
    const suggestions = [...new Set(result.hits.map((h) => h.title))].slice(0, 6);
    return json({ suggestions }, { headers: { 'cache-control': 'public, max-age=60' } });
  }),
);
