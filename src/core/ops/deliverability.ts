/**
 * Délivrabilité e-mail (H11, D3) — analyseurs purs, testés sans réseau :
 * - SPF : un seul enregistrement `v=spf1`, terminaison `-all` / `~all` (`?all` / `+all` refusés) ;
 * - DKIM : enregistrement `v=DKIM1` du sélecteur, clé publique `p=` non vide (vide = clé révoquée) ;
 * - DMARC : `v=DMARC1`, politique `p=` comparée au minimum attendu (`quarantine` par défaut ;
 *   `none` = avertissement) ;
 * - couverture `List-Unsubscribe` : le `h=` d'une **signature** `DKIM-Signature` (en-têtes d'un
 *   message réellement reçu — le DNS ne publie pas la liste des en-têtes signés) doit contenir
 *   `list-unsubscribe` et `list-unsubscribe-post` (RFC 8058, sinon le « un clic » est ignoré).
 */
import type { DmarcPolicy } from "./settings";

export type CheckLevel = "ok" | "warn" | "error";
export interface DeliverabilityCheck { readonly id: "spf" | "dkim" | "dmarc" | "list-unsubscribe"; readonly level: CheckLevel; readonly code: string; readonly detail?: string }

const joinTxt = (records: readonly (readonly string[])[]) => records.map((chunks) => chunks.join(""));
export const tags = (record: string): Record<string, string> =>
  Object.fromEntries(record.split(";").map((p) => p.trim()).filter(Boolean).map((p) => { const i = p.indexOf("="); return i < 0 ? [p.toLowerCase(), ""] : [p.slice(0, i).trim().toLowerCase(), p.slice(i + 1).replace(/\s+/g, "").trim()]; }));

export function checkSpf(txt: readonly (readonly string[])[]): DeliverabilityCheck {
  const spf = joinTxt(txt).filter((r) => /^v=spf1(\s|$)/i.test(r.trim()));
  if (spf.length === 0) return { id: "spf", level: "error", code: "missing" };
  if (spf.length > 1) return { id: "spf", level: "error", code: "multiple", detail: `${spf.length}` };
  const record = spf[0]!.trim();
  const all = /(^|\s)([-~?+]?)all(\s|$)/i.exec(record);
  if (!all) return /(^|\s)redirect=/i.test(record) ? { id: "spf", level: "ok", code: "redirect", detail: record } : { id: "spf", level: "warn", code: "no-all", detail: record };
  const q = all[2] || "+";
  if (q === "-" || q === "~") return { id: "spf", level: "ok", code: q === "-" ? "hardfail" : "softfail", detail: record };
  return { id: "spf", level: "error", code: q === "?" ? "neutral" : "pass-all", detail: record };
}

export function checkDkimRecord(selector: string, txt: readonly (readonly string[])[] | null): DeliverabilityCheck {
  if (!txt || txt.length === 0) return { id: "dkim", level: "error", code: "missing", detail: selector };
  const record = joinTxt(txt).find((r) => /(^|;)\s*(v=DKIM1|p=)/i.test(r)) ?? joinTxt(txt)[0]!;
  const t = tags(record);
  if (t.v && t.v.toUpperCase() !== "DKIM1") return { id: "dkim", level: "error", code: "bad-version", detail: selector };
  if (t.p === undefined) return { id: "dkim", level: "error", code: "no-key", detail: selector };
  if (t.p === "") return { id: "dkim", level: "error", code: "revoked", detail: selector };
  if (t.t?.split(":").includes("y")) return { id: "dkim", level: "warn", code: "testing", detail: selector };
  return { id: "dkim", level: "ok", code: "present", detail: selector };
}

const POLICY_RANK: Record<DmarcPolicy, number> = { none: 0, quarantine: 1, reject: 2 };
export function checkDmarc(txt: readonly (readonly string[])[] | null, minPolicy: DmarcPolicy): DeliverabilityCheck {
  const record = (txt ? joinTxt(txt) : []).find((r) => /^v=DMARC1/i.test(r.trim()));
  if (!record) return { id: "dmarc", level: "error", code: "missing" };
  const p = tags(record).p?.toLowerCase() as DmarcPolicy | undefined;
  if (!p || !(p in POLICY_RANK)) return { id: "dmarc", level: "error", code: "invalid-policy", detail: record };
  if (POLICY_RANK[p] >= POLICY_RANK[minPolicy]) return { id: "dmarc", level: "ok", code: p, detail: record };
  return { id: "dmarc", level: p === "none" ? "warn" : "error", code: `weak-${p}`, detail: record };
}

/** En-têtes repliés d'un message brut (RFC 5322) : nom (minuscules) → valeurs. */
export function parseHeaders(raw: string): Map<string, string[]> {
  const head = raw.replace(/\r\n/g, "\n").split(/\n\n/, 1)[0] ?? "";
  const out = new Map<string, string[]>();
  let current: [string, string] | null = null;
  const flush = () => { if (current) out.set(current[0], [...(out.get(current[0]) ?? []), current[1].trim()]); };
  for (const line of head.split("\n")) {
    if (/^[ \t]/.test(line) && current) { current[1] += ` ${line.trim()}`; continue; }
    flush();
    const i = line.indexOf(":");
    current = i > 0 ? [line.slice(0, i).trim().toLowerCase(), line.slice(i + 1)] : null;
  }
  flush();
  return out;
}

/** Vérifie que l'une des signatures DKIM (du domaine attendu, si fourni) couvre List-Unsubscribe(-Post). */
export function checkListUnsubscribeCoverage(rawHeaders: string, domain: string | null): DeliverabilityCheck {
  const headers = parseHeaders(rawHeaders);
  if (!headers.has("list-unsubscribe")) return { id: "list-unsubscribe", level: "error", code: "header-missing" };
  if (!headers.has("list-unsubscribe-post")) return { id: "list-unsubscribe", level: "error", code: "post-missing" };
  const signatures = (headers.get("dkim-signature") ?? []).map(tags).filter((t) => !domain || t.d?.toLowerCase() === domain.toLowerCase() || t.d?.toLowerCase().endsWith(`.${domain.toLowerCase()}`) || domain.toLowerCase().endsWith(`.${t.d?.toLowerCase()}`));
  if (signatures.length === 0) return { id: "list-unsubscribe", level: "error", code: "no-signature", detail: domain ?? undefined };
  const covered = signatures.find((t) => { const signed = (t.h ?? "").toLowerCase().split(":"); return signed.includes("list-unsubscribe") && signed.includes("list-unsubscribe-post"); });
  return covered ? { id: "list-unsubscribe", level: "ok", code: "covered", detail: `d=${covered.d} s=${covered.s}` } : { id: "list-unsubscribe", level: "error", code: "not-signed", detail: signatures.map((t) => `d=${t.d} h=${t.h}`).join(" | ").slice(0, 300) };
}

/** Sélecteurs DKIM usuels par fournisseur (si aucun n'est réglé). */
export function defaultDkimSelectors(provider: string | undefined): string[] {
  switch ((provider ?? "").toUpperCase()) {
    case "BREVO": return ["brevo1", "brevo2", "mail"];
    case "RESEND": return ["resend"];
    default: return ["default", "s1", "google"];
  }
}

export const worstLevel = (checks: readonly DeliverabilityCheck[]): CheckLevel => (checks.some((c) => c.level === "error") ? "error" : checks.some((c) => c.level === "warn") ? "warn" : "ok");
