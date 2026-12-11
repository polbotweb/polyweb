/** /api/cron/privacy — prépare les exports RGPD asynchrones (H18). */
import { Effect } from "effect";
import { json } from "@/lib/effect/http";
import { cronRoute } from "@/core/scheduling/server/run";
import { processPersonalDataRequests } from "@/core/ops/server/privacy";

export const prerender = false;
export const POST = cronRoute("privacy", () =>
  Effect.gen(function* () {
    const result = yield* processPersonalDataRequests(2);
    return json({ ok: true, ...result }, { headers: { "cache-control": "no-store" } });
  }),
);
export const GET = POST;
