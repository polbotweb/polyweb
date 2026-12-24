/// <reference path="../.astro/types.d.ts" />

type Auth = typeof import("./lib/auth").auth;
type Session = Auth["$Infer"]["Session"];

declare namespace App {
  interface Locals {
    user: Session["user"] | null;
    session: (Session["session"] & { impersonatedBy?: string | null }) | null;
    /** Site résolu depuis l'en-tête Host (multi-site, brique j). null si la base est indisponible. */
    site: import("./modules/sites/domain/sites").Site | null;
    /** Identifiant de corrélation (X-Request-Id entrant validé, sinon UUID) — H6. */
    requestId: string;
    /** Contexte de trace W3C entrant (`traceparent`), propagé aux webhooks sortants. */
    traceparent: string | null;
    /** Exigence 2FA en délai de grâce (ISO) : bandeau d'avertissement dans l'administration. */
    twoFactorGraceUntil?: string;
    maintenance?: { message: string | null; retryAfterMinutes: number };
    /** Contexte back-office d'organisation injecté par requireOrgPermission lors d'un rewrite interne. */
    orgAdmin?: import("./lib/admin/tenant-context").OrgAdminLocals;
  }
}
