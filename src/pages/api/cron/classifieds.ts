/**
 * POST /api/cron/classifieds — expire les annonces échues et émet les relances
 * d'expiration (idempotentes). Authentifié par `CRON_SECRET`.
 */
import { Effect } from "effect";
import { json } from "@/lib/effect/http";
import { expireDueAds, notifyExpiringAds } from "@/modules/classifieds/services/expire";
import { cronRoute } from "@/core/scheduling/server/run";

export const prerender = false;
export const POST = cronRoute("classifieds", () =>
  Effect.gen(function* () {
    const expired = yield* expireDueAds();
    const expiring = yield* notifyExpiringAds();
    return json({ ok: true, expired, expiring }, { headers: { "cache-control": "no-store" } });
  }),
);
export const GET = POST;
