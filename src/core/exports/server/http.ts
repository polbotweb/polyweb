/**
 * Adaptateurs HTTP des exports : lecture de la demande (JSON ou formulaire), résolution du tenant
 * (slug d'organisation vérifié par l'accès, jamais d'identifiant brut fourni par le client),
 * réponse en flux pour l'export synchrone, en-têtes de sécurité du téléchargement.
 */
import { eq } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { organization } from "@database/schemas/auth.schema";
import { NotFoundError, ValidationError } from "@/lib/effect/errors";
import { dbTry } from "@/lib/effect/run";
import { contentDisposition } from "../sanitize";
import { MIME, fileNameOf, streamExport, type ExportPlan } from "../engine";
import type { ExportContext } from "../registry";
import type { ExportFormat } from "../types";
import { finishSyncJob } from "./jobs";

/** Organisation ciblée : slug (pages d'organisation) → id ; absent → plateforme (`null`). */
export const resolveTenant = (slug: string | null | undefined) =>
  Effect.gen(function* () {
    if (!slug) return null;
    if (!/^[a-z0-9][a-z0-9-]{0,80}$/i.test(slug)) return yield* new ValidationError({ issues: [{ path: "organization", message: "slug invalide" }] });
    const [org] = yield* dbTry("exports.org.bySlug", () => getDrizzle().select({ id: organization.id }).from(organization).where(eq(organization.slug, slug)).limit(1));
    if (!org) return yield* new NotFoundError({ entity: "organization", id: slug });
    return org.id;
  });

export interface ParsedExportBody {
  readonly organization: string | null;
  readonly exportIds: string[];
  readonly format: string;
  readonly templateId: string | null;
  readonly columns: string[];
  readonly filters: URLSearchParams;
  readonly returnTo: string | null;
  readonly locale: string | null;
  readonly packFormat: string | null;
}

const list = (values: unknown): string[] => (Array.isArray(values) ? values : typeof values === "string" ? values.split(",") : []).map((v) => String(v).trim()).filter(Boolean).slice(0, 200);

/** Corps JSON (`application/json`) ou formulaire (bouton « Exporter » sans JavaScript). */
export const parseExportBody = (request: Request) =>
  Effect.tryPromise({
    try: async (): Promise<ParsedExportBody> => {
      const type = request.headers.get("content-type") ?? "";
      if (type.includes("application/json")) {
        const body = (await request.json()) as Record<string, unknown>;
        const filters = new URLSearchParams();
        for (const [k, v] of Object.entries((body.filters ?? {}) as Record<string, unknown>)) for (const item of Array.isArray(v) ? v : [v]) if (item !== null && item !== undefined) filters.append(k, String(item));
        return {
          organization: typeof body.organization === "string" ? body.organization : null,
          exportIds: list(body.exportIds ?? body.exportId), format: String(body.format ?? ""), templateId: typeof body.templateId === "string" && body.templateId ? body.templateId : null,
          columns: list(body.columns), filters, returnTo: typeof body.returnTo === "string" ? body.returnTo : null, locale: typeof body.locale === "string" ? body.locale : null,
          packFormat: typeof body.packFormat === "string" ? body.packFormat : null,
        };
      }
      const form = await request.formData();
      const filters = new URLSearchParams(String(form.get("filters") ?? ""));
      for (const id of form.getAll("ids")) filters.append("ids", String(id));
      return {
        organization: (form.get("organization") as string | null) || null,
        exportIds: list(form.getAll("exportId").map(String)), format: String(form.get("format") ?? ""), templateId: (form.get("templateId") as string | null) || null,
        columns: list(form.getAll("columns").map(String)), filters, returnTo: (form.get("returnTo") as string | null) || null, locale: (form.get("locale") as string | null) || null,
        packFormat: (form.get("packFormat") as string | null) || null,
      };
    },
    catch: () => new ValidationError({ issues: [{ path: "body", message: "corps illisible" }] }),
  });

/** Chemin de retour sûr (même origine, chemin absolu sans schéma ni `//`). */
export const safeReturnTo = (value: string | null, fallback: string): string =>
  value && /^\/(?!\/)[A-Za-z0-9\-._~!$&'()*+,;=:@/%?]*$/.test(value) ? value : fallback;

export const downloadHeaders = (fileName: string, contentType: string): Record<string, string> => ({
  "content-type": contentType,
  "content-disposition": contentDisposition(fileName),
  "x-content-type-options": "nosniff",
  "cache-control": "private, no-store",
  "referrer-policy": "no-referrer",
});

/** Export synchrone diffusé directement (mémoire constante) ; le job est clos en fin de flux. */
export const streamSyncResponse = (input: { readonly jobId: string; readonly plan: ExportPlan; readonly ctx: ExportContext; readonly pseudonymKey: string }) => {
  const { stats, body } = streamExport(input.plan, input.ctx, input.pseudonymKey);
  const iterator = body[Symbol.asyncIterator]();
  const finish = (outcome: Parameters<typeof finishSyncJob>[3]) => Effect.runPromise(finishSyncJob(input.jobId, input.ctx.organizationId, input.ctx.userId, outcome));
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const next = await iterator.next();
        if (next.done) {
          controller.close();
          await finish({ ok: true, rows: stats.rows, bytes: stats.bytes, sha256: stats.sha256 });
          return;
        }
        controller.enqueue(next.value);
      } catch (error) {
        await finish({ ok: false, error: String((error as Error)?.message ?? error) });
        controller.error(error);
      }
    },
    async cancel() {
      await iterator.return?.(undefined as never);
      await finish({ ok: false, error: "client aborted" });
    },
  });
  return new Response(stream, { status: 200, headers: downloadHeaders(fileNameOf(input.plan), MIME[input.plan.format as ExportFormat]) });
};

/** Réponse d'une action de formulaire : JSON si demandé, sinon 303 vers `returnTo` (chemin local). */
export const actionResponse = (request: Request, form: FormData | null, fallback: string, body: Record<string, unknown>, query: Record<string, string> = {}) => {
  if ((request.headers.get("accept") ?? "").includes("application/json")) return new Response(JSON.stringify({ ok: true, ...body }), { status: 200, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  const target = safeReturnTo((form?.get("returnTo") as string | null) || null, fallback);
  const qs = new URLSearchParams(query).toString();
  return new Response(null, { status: 303, headers: { location: qs ? `${target}${target.includes("?") ? "&" : "?"}${qs}` : target, "cache-control": "no-store" } });
};

/** Lecture tolérante du formulaire (multipart ou urlencoded) ; JSON converti en FormData. */
export const readForm = (request: Request) =>
  Effect.tryPromise({
    try: async () => {
      if ((request.headers.get("content-type") ?? "").includes("application/json")) {
        const body = (await request.json()) as Record<string, unknown>;
        const form = new FormData();
        for (const [k, v] of Object.entries(body)) form.set(k, typeof v === "string" ? v : JSON.stringify(v));
        return form;
      }
      return await request.formData();
    },
    catch: () => new ValidationError({ issues: [{ path: "body", message: "corps illisible" }] }),
  });

/** Base des pages exports/imports pour un tenant : `/fr/admin` ou `/fr/organizations/<slug>`. */
export const pagesBase = (locale: string, orgSlug: string | null) => (orgSlug ? `/${locale}/organizations/${orgSlug}` : `/${locale}/admin`);
