/**
 * Recherche PUBLIQUE (S15) : documents publiés du site courant uniquement (`search_documents`,
 * table distincte de la projection admin), insensible aux accents, tolérante aux fautes, synonymes
 * et meilleurs résultats « public » de l'organisation du site, analytique sans donnée personnelle.
 */
import { Effect } from 'effect';
import { decode } from '@/lib/effect/schema';
import { recordSearch } from '@/core/search/server/analytics';
import { SearchIndex, SearchQuery, SEARCH_KINDS, type SearchKind } from './search';

export interface PublicSearchInput {
  readonly site: { readonly id: string; readonly organizationId?: string | null };
  readonly q: string;
  readonly locale: string;
  readonly kind?: string | null;
  readonly page?: number;
  readonly perPage?: number;
  readonly track?: boolean;
  readonly headers?: Headers;
}

export const publicSearch = (input: PublicSearchInput) =>
  Effect.gen(function* () {
    const perPage = Math.min(Math.max(input.perPage ?? 10, 1), 50);
    const page = Math.min(Math.max(Math.trunc(input.page ?? 1), 1), 100);
    const kinds = input.kind && (SEARCH_KINDS as readonly string[]).includes(input.kind) ? [input.kind as SearchKind] : undefined;
    const query = yield* decode(SearchQuery)({ q: input.q, siteId: input.site.id, locale: input.locale, ...(kinds ? { kinds } : {}), limit: perPage, offset: (page - 1) * perPage });
    const search = yield* SearchIndex;
    const result = yield* search.search(query);
    const queryId = input.track && input.headers
      ? yield* recordSearch({ organizationId: input.site.organizationId ?? null, siteId: input.site.id, surface: 'public', query: query.q, locale: input.locale, results: result.total, headers: input.headers })
      : null;
    return { ...result, q: query.q, page, perPage, pages: Math.max(1, Math.ceil(result.total / perPage)), queryId };
  });
