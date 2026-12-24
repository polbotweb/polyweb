/**
 * Tâche planifiée de synchronisation PA : suivi des statuts AFNOR XP Z12-012
 * et relève des factures fournisseurs entrantes pour chaque organisation activée.
 */
import { eq, inArray } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { tenantScopeFilter } from "@/core/tenancy/scope";
import { dbTry } from "@/lib/effect/run";
import { einvoiceSettings, einvoiceTransmissions } from "../schema";
import { einvoiceTransmissionService } from "./transmission.service";

export const einvoiceCronService = {
  runScheduledSync: () =>
    Effect.gen(function* () {
      const activeOrgs = yield* dbTry("einvoicing.cron.orgs", () =>
        getDrizzle().select().from(einvoiceSettings).where(eq(einvoiceSettings.enabled, true)),
      );
      let synced = 0;
      let incomingCount = 0;

      for (const cfg of activeOrgs) {
        const open = yield* dbTry("einvoicing.cron.openTx", () =>
          getDrizzle()
            .select({ id: einvoiceTransmissions.id })
            .from(einvoiceTransmissions)
            .where(
              tenantScopeFilter(
                einvoiceTransmissions.organizationId,
                cfg.organizationId,
                eq(einvoiceTransmissions.direction, "outbound"),
                inArray(einvoiceTransmissions.lifecycleStatus, ["DEPOSITED", "AVAILABLE", "RECEIVED", "APPROVED"]),
              ),
            )
            .limit(50),
        );
        for (const row of open) {
          yield* einvoiceTransmissionService.syncStatus(cfg.organizationId, row.id, null).pipe(Effect.ignore);
          synced += 1;
        }
        const pulled = yield* einvoiceTransmissionService.pullIncoming(cfg.organizationId, null).pipe(
          Effect.catch(() => Effect.succeed([])),
        );
        incomingCount += pulled.length;
      }

      return { organizations: activeOrgs.length, synced, incomingCount };
    }),
};
