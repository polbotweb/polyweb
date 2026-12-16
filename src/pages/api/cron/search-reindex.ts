/** POST /api/cron/search-reindex — réindexation complète (CRON_SECRET). */
import { Effect } from 'effect';
import { json } from '@/lib/effect/http';
import { reindex } from '@/lib/search/indexer';
import { cronRoute } from "@/core/scheduling/server/run";

export const prerender = false;
export const POST = cronRoute("search-reindex", () =>
  Effect.gen(function* () {
    const counts = yield* reindex();
    return json({ ok: true, sites: Object.keys(counts).length, documents: Object.values(counts).reduce((a, b) => a + b, 0) }, { headers: { 'cache-control': 'no-store' } });
  }),
);
export const GET = POST;
