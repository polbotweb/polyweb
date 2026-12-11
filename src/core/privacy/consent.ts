/**
 * Preuve du consentement aux cookies (H18) : sujet haché (HMAC du secret de signature sur
 * l'identifiant du compte, sinon l'identifiant pseudonyme du navigateur), date, version de la
 * politique (`COOKIE_POLICY_VERSION`), catégories, action (accord / retrait). Incluse dans l'export
 * RGPD (table `cookie_consents`), purgée après la durée de preuve réglée (5 ans par défaut).
 */
import { createHmac } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { dbTry } from "@/lib/effect/run";
import { appConfigFrom } from "@/lib/effect/config";
import { cookieConsents } from "@/core/ops/schema";

export const cookiePolicyVersion = () => (process.env.COOKIE_POLICY_VERSION ?? "1").slice(0, 40);

export const consentSubjectHash = (subject: string) => createHmac("sha256", `polyweb:consent:${appConfigFrom(process.env).signingSecret}`).update(subject).digest("hex");

export interface ConsentInput {
  readonly userId: string | null;
  readonly subject: string;
  readonly analytics: boolean;
  readonly marketing: boolean;
  readonly action: "grant" | "withdraw";
  readonly locale: string | null;
}

export function parseConsentBody(raw: unknown, userId: string | null): ConsentInput | null {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
  if (!o) return null;
  const subject = typeof o.subject === "string" && /^[A-Za-z0-9-]{8,64}$/.test(o.subject) ? o.subject : null;
  if (!subject && !userId) return null;
  if (typeof o.analytics !== "boolean" || typeof o.marketing !== "boolean") return null;
  const locale = typeof o.locale === "string" && /^[a-z]{2}(-[A-Za-z]{2})?$/.test(o.locale) ? o.locale.slice(0, 5) : null;
  return { userId, subject: userId ? `user:${userId}` : `anon:${subject}`, analytics: o.analytics, marketing: o.marketing, action: o.action === "withdraw" ? "withdraw" : "grant", locale };
}

export const recordConsent = (input: ConsentInput) =>
  dbTry("privacy.consent.insert", () =>
    getDrizzle().insert(cookieConsents).values({
      userId: input.userId,
      subjectHash: consentSubjectHash(input.subject),
      policyVersion: cookiePolicyVersion(),
      categories: { necessary: true, analytics: input.analytics, marketing: input.marketing },
      action: input.action,
      locale: input.locale,
    }).returning({ id: cookieConsents.id }),
  ).pipe(Effect.map((rows) => rows[0]?.id ?? null));

export const latestConsentFor = (userId: string) =>
  dbTry("privacy.consent.latest", () => getDrizzle().select().from(cookieConsents).where(eq(cookieConsents.userId, userId)).orderBy(desc(cookieConsents.createdAt)).limit(1)).pipe(
    Effect.map((rows) => rows[0] ?? null),
    Effect.orElseSucceed(() => null),
  );
