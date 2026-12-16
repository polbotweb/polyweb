/** Adaptateurs HTTP de la recherche admin : paramètres, base des liens, réponse JSON sans cache. */
import { json } from "@/lib/effect/http";
import type { AdminSearchInput } from "./query";

const LANGS = new Set(["fr", "en", "es", "ar"]);
export const langOf = (raw: string | null | undefined) => (raw && LANGS.has(raw) ? raw : "fr");
const SLUG = /^[a-z0-9][a-z0-9-]{0,80}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-z][a-zA-Z0-9]*(\.[a-z][a-zA-Z0-9]*)?$/;

/** Base des liens de résultats : `/fr` ou `/fr/organizations/<slug>`. */
export const basePathOf = (lang: string, orgSlug: string | null) => (orgSlug && SLUG.test(orgSlug) ? `/${lang}/organizations/${orgSlug}` : `/${lang}`);

export const searchParamsInput = (p: URLSearchParams): Omit<AdminSearchInput, "user" | "organizationId" | "basePath"> => {
  const many = (k: string) => p.getAll(k).flatMap((v) => v.split(",")).map((v) => v.trim()).filter((v) => ID.test(v)).slice(0, 50);
  const date = (k: string) => { const v = p.get(k); return v && DATE.test(v) ? v : undefined; };
  const status = p.get("status")?.trim();
  return {
    q: (p.get("q") ?? "").slice(0, 200),
    locale: langOf(p.get("lang")),
    entities: many("entity"),
    modules: many("module"),
    ...(status && /^[A-Za-z_-]{1,40}$/.test(status) ? { status } : {}),
    ...(date("from") ? { from: date("from") } : {}),
    ...(date("to") ? { to: date("to") } : {}),
    limit: Math.min(Number(p.get("limit")) || 0, 50) || undefined,
    offset: Math.min(Math.max(Number(p.get("offset")) || 0, 0), 1000),
    compact: p.get("compact") === "1",
  };
};

export const noStoreJson = (body: unknown, status = 200) => json(body, { status, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });
