/**
 * Violations CSP (H1) : analyse des deux formats navigateur et agrégation sans donnée personnelle.
 * `blocked` ne garde que l'origine (ou le mot-clé `inline` / `eval` / `data` / `blob`) ; le document
 * ne garde que le chemin (sans query string ni fragment ; segments longs masqués).
 */
import { createHash } from "node:crypto";
import { desc, gte, sql } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { dbTry } from "@/lib/effect/run";
import { cspReports } from "../schema";

export interface CspViolation {
  readonly directive: string;
  readonly blocked: string;
  readonly documentPath: string;
  readonly disposition: "enforce" | "report";
}

const KEYWORDS = new Set(["inline", "eval", "data", "blob", "self", "wasm-eval", "trusted-types-policy", "trusted-types-sink"]);

export function normalizeBlocked(raw: unknown): string {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return "unknown";
  if (KEYWORDS.has(value.toLowerCase())) return value.toLowerCase();
  try {
    const u = new URL(value);
    if (u.protocol === "data:" || u.protocol === "blob:") return u.protocol.slice(0, -1);
    return u.origin.slice(0, 200);
  } catch {
    return value.replace(/[^a-z0-9:._-]/gi, "").slice(0, 60) || "unknown";
  }
}

export function normalizeDocumentPath(raw: unknown): string {
  try {
    const u = new URL(typeof raw === "string" ? raw : "");
    return u.pathname.split("/").map((s) => (s.length > 40 ? ":redacted" : s)).join("/").slice(0, 300) || "/";
  } catch {
    return "/";
  }
}

const directiveOf = (body: Record<string, unknown>) =>
  String(body["effective-directive"] ?? body.effectiveDirective ?? body["violated-directive"] ?? body.violatedDirective ?? "unknown").split(" ")[0]!.replace(/[^a-z-]/gi, "").slice(0, 80) || "unknown";

/** Analyse un corps `application/csp-report` ou `application/reports+json` (au plus 20 rapports). */
export function parseCspReports(text: string): CspViolation[] {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return []; }
  const items: Record<string, unknown>[] = [];
  if (Array.isArray(data)) {
    for (const r of data.slice(0, 20)) {
      const report = r as { type?: string; body?: Record<string, unknown> };
      if (report?.type === "csp-violation" && report.body && typeof report.body === "object") items.push(report.body);
    }
  } else if (data && typeof data === "object" && (data as Record<string, unknown>)["csp-report"]) {
    items.push((data as { "csp-report": Record<string, unknown> })["csp-report"]);
  }
  return items.map((b) => ({
    directive: directiveOf(b),
    blocked: normalizeBlocked(b["blocked-uri"] ?? b.blockedURL ?? b.blockedUri),
    documentPath: normalizeDocumentPath(b["document-uri"] ?? b.documentURL ?? b.documentUri),
    disposition: String(b.disposition ?? "enforce") === "report" ? "report" : "enforce",
  }));
}

export const cspFingerprint = (v: CspViolation, organizationId: string | null) =>
  createHash("sha256").update(`${organizationId ?? ""}|${v.directive}|${v.blocked}|${v.documentPath}|${v.disposition}`).digest("hex");

export const recordCspReports = (violations: readonly CspViolation[], organizationId: string | null) =>
  Effect.forEach(
    violations,
    (v) =>
      dbTry("ops.csp.record", () =>
        getDrizzle()
          .insert(cspReports)
          .values({ fingerprint: cspFingerprint(v, organizationId), organizationId, directive: v.directive, blocked: v.blocked, documentPath: v.documentPath, disposition: v.disposition })
          .onConflictDoUpdate({ target: cspReports.fingerprint, set: { count: sql`${cspReports.count} + 1`, lastSeenAt: new Date() } }),
      ).pipe(Effect.orElseSucceed(() => undefined)),
    { discard: true },
  );

/** Dernières violations (écran d'exploitation). */
export const recentCspReports = (days = 30, limit = 50) =>
  dbTry("ops.csp.recent", () =>
    getDrizzle().select().from(cspReports).where(gte(cspReports.lastSeenAt, new Date(Date.now() - days * 86_400_000))).orderBy(desc(cspReports.lastSeenAt)).limit(limit),
  ).pipe(Effect.orElseSucceed(() => [] as (typeof cspReports.$inferSelect)[]));
