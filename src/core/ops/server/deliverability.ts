/**
 * Vérification DNS de délivrabilité (H11) — `node:dns/promises`, sans dépendance. Utilisée par
 * `pnpm smtp:check` et la carte « Délivrabilité » de l'écran d'exploitation.
 */
import { resolveTxt } from "node:dns/promises";
import { Effect } from "effect";
import { checkDkimRecord, checkDmarc, checkListUnsubscribeCoverage, checkSpf, defaultDkimSelectors, worstLevel, type DeliverabilityCheck } from "../deliverability";
import type { OpsSettings } from "../settings";

const txt = (name: string) =>
  Effect.tryPromise(() => resolveTxt(name)).pipe(
    Effect.timeout("5 seconds"),
    Effect.orElseSucceed(() => null as string[][] | null),
  );

/** Domaine d'expédition : réglage, sinon domaine de `SMTP_FROM_EMAIL`. */
export const senderDomain = (settings: OpsSettings["deliverability"], env: Readonly<Record<string, string | undefined>> = process.env) =>
  settings.domain ?? env.SMTP_FROM_EMAIL?.split("@")[1]?.trim().toLowerCase() ?? null;

export interface DeliverabilityReport { readonly domain: string | null; readonly level: DeliverabilityCheck["level"]; readonly checks: readonly DeliverabilityCheck[]; readonly checkedAt: string }

export const checkDeliverability = (settings: OpsSettings["deliverability"], options: { readonly rawHeaders?: string | null; readonly env?: Readonly<Record<string, string | undefined>> } = {}) =>
  Effect.gen(function* () {
    const env = options.env ?? process.env;
    const domain = senderDomain(settings, env);
    if (!domain) {
      const report: DeliverabilityReport = { domain: null, level: "error", checks: [{ id: "spf", level: "error", code: "no-domain" }], checkedAt: new Date().toISOString() };
      return report;
    }
    const selectors = settings.dkimSelectors.length ? settings.dkimSelectors : defaultDkimSelectors(env.SMTP_PROVIDER);
    const [spf, dmarc, dkim] = yield* Effect.all([
      txt(domain).pipe(Effect.map((r) => checkSpf(r ?? []))),
      txt(`_dmarc.${domain}`).pipe(Effect.map((r) => checkDmarc(r, settings.dmarcMinPolicy))),
      Effect.forEach(selectors, (s) => txt(`${s}._domainkey.${domain}`).pipe(Effect.map((r) => checkDkimRecord(s, r))), { concurrency: 4 }),
    ], { concurrency: 3 });
    // Un sélecteur valide suffit ; sinon le premier diagnostic.
    const dkimCheck = dkim.find((c) => c.level === "ok") ?? dkim.find((c) => c.level === "warn") ?? dkim[0]!;
    const checks: DeliverabilityCheck[] = [spf, dkimCheck, dmarc];
    if (options.rawHeaders?.trim()) checks.push(checkListUnsubscribeCoverage(options.rawHeaders, domain));
    else if (settings.requireListUnsubscribeSigned) checks.push({ id: "list-unsubscribe", level: "warn", code: "unverified" });
    const report: DeliverabilityReport = { domain, level: worstLevel(checks), checks, checkedAt: new Date().toISOString() };
    return report;
  });
