/**
 * Exports core (E12) — journal d'audit, soumissions de formulaires, membres et rôles, matrice de
 * permissions, journal des e-mails et notifications, inventaire des médias, approbations,
 * analytique de recherche. Serveur uniquement ; enregistrés par `src/modules/exports.ts`.
 */
import { sql } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { auditLog } from "@database/schemas/audit-log.schema";
import { organizationRole, user } from "@database/schemas/auth.schema";
import { sites } from "@database/schemas/content.schema";
import { forms, formSubmissions } from "@database/schemas/forms.schema";
import { mediaFiles } from "@database/schemas/media.schema";
import { emailOutbox, notifications } from "@database/schemas/notifications.schema";
import { approvalRequests } from "@/core/approvals/schema";
import { searchQueries } from "@/core/search/schema";
import { dbTry } from "@/lib/effect/run";
import { L } from "./labels";
import type { ExportDefinition } from "./registry";
import { tableExport } from "./table";

const core = { namespace: "exports", action: "core" } as const;

const rolesQuery = (organizationId: string) => getDrizzle().select().from(organizationRole).where(sql`${organizationRole.organizationId} = ${organizationId}`);

/** Matrice des permissions : rôles prédéfinis + rôles personnalisés de l'org, une ligne par (rôle, namespace). */
const permissionMatrix: ExportDefinition<Record<string, unknown>> = {
  id: "core.permissionMatrix",
  module: "core",
  label: L("Matrice des permissions", "Permission matrix", "Matriz de permisos", "مصفوفة الصلاحيات"),
  permission: core,
  dateFilter: false,
  columns: [
    { key: "role", label: L("Rôle", "Role", "Rol", "الدور"), type: "text", value: (r) => r.role as string },
    { key: "custom", label: L("Personnalisé", "Custom", "Personalizado", "مخصص"), type: "bool", value: (r) => r.custom as boolean },
    { key: "namespace", label: L("Domaine", "Namespace", "Ámbito", "النطاق"), type: "text", value: (r) => r.namespace as string },
    { key: "actions", label: L("Actions autorisées", "Allowed actions", "Acciones permitidas", "الإجراءات المسموحة"), type: "text", value: (r) => r.actions as string },
  ],
  source: (ctx) =>
    Effect.gen(function* () {
      const P = yield* Effect.promise(() => import("@/lib/permissions"));
      const predefined = ctx.organizationId === null
        ? { admin: P.adminRole, editor: P.editorRole, user: P.userRole }
        : { owner: P.orgOwnerRole, admin: P.orgAdminRole, member: P.orgMemberRole };
      const rows: Record<string, unknown>[] = [];
      for (const [role, def] of Object.entries(predefined)) {
        for (const [namespace, actions] of Object.entries(def.statements as Record<string, readonly string[]>)) if (actions.length) rows.push({ role, custom: false, namespace, actions: [...actions].join(", ") });
      }
      if (ctx.organizationId !== null) {
        const custom = yield* dbTry("exports.core.roles", () => rolesQuery(ctx.organizationId!));
        for (const role of custom) {
          let parsed: Record<string, string[]> = {};
          try { parsed = JSON.parse(role.permission) as Record<string, string[]>; } catch { parsed = {}; }
          for (const [namespace, actions] of Object.entries(parsed)) if (Array.isArray(actions) && actions.length) rows.push({ role: role.role, custom: true, namespace, actions: actions.join(", ") });
        }
      }
      return { rows, next: null };
    }),
  count: () => Effect.succeed(500),
  inspect: (ctx) => (ctx.organizationId === null ? { sql: "-- rôles prédéfinis (code, aucune donnée d'organisation)", params: [] } : rolesQuery(ctx.organizationId).toSQL()),
};

const memberOf = (organizationId: string | null) =>
  organizationId === null ? sql`true` : sql`${user.id} in (select m.user_id from member m where m.organization_id = ${organizationId})`;

export const coreExports: ExportDefinition[] = [
  tableExport({
    id: "core.audit", label: L("Journal d'audit", "Audit log", "Registro de auditoría", "سجل التدقيق"), permission: { namespace: "audit", action: "export" }, table: auditLog, include: ["id", "createdAt", "action", "module", "outcome", "userId", "siteId", "resource", "resourceId", "ipAddress", "userAgent", "metadata"],
    computed: { userName: { sql: sql`(select u.name from "user" u where u.id = ${auditLog.userId})` } }, searchColumns: ["action", "resource", "resourceId"],
    templates: [{ id: "legacy", label: L("Format historique (« , »)", "Legacy format (\",\")", "Formato histórico («,»)", "الصيغة السابقة (« , »)"), columns: ["createdAt", "action", "module", "outcome", "userName", "siteId", "resource", "resourceId"], format: "csv", options: { delimiter: ",", quoting: "all", encoding: "utf8bom", dateFormat: "iso", header: "keys" } }],
  }),
  tableExport({
    id: "core.formSubmissions", label: L("Soumissions de formulaires", "Form submissions", "Envíos de formularios", "إرسالات النماذج"), permission: { namespace: "formSubmission", action: "export" }, table: formSubmissions,
    include: ["id", "formId", "createdAt", "status", "locale", "data"], overrides: { data: { pii: "personal" } },
    tenant: (organizationId) => sql`${formSubmissions.formId} in (select f.id from ${forms} f where f.site_id in (select s.id from ${sites} s where ${organizationId === null ? sql`s.organization_id is null` : sql`s.organization_id = ${organizationId}`}))`,
    computed: { formName: { sql: sql`(select f.name from forms f where f.id = ${formSubmissions.formId})` } },
  }),
  tableExport({
    id: "core.members", label: L("Membres et rôles", "Members and roles", "Miembros y roles", "الأعضاء والأدوار"), permission: core, table: user,
    include: ["id", "name", "email", "emailVerified", "role", "banned", "twoFactorEnabled", "createdAt"],
    tenant: memberOf,
    computed: { orgRole: { sql: (ctx) => (ctx.organizationId === null ? sql`${user.role}` : sql`(select string_agg(m.role, ', ') from member m where m.user_id = ${user.id} and m.organization_id = ${ctx.organizationId})`) } },
    searchColumns: ["name", "email"],
  }),
  permissionMatrix,
  tableExport({ id: "core.emails", label: L("Journal des e-mails", "Email log", "Registro de correos", "سجل البريد الإلكتروني"), permission: core, table: emailOutbox, include: ["id", "createdAt", "toEmail", "locale", "template", "category", "status", "attempts", "sentAt", "lastError"], searchColumns: ["toEmail", "template"] }),
  tableExport({ id: "core.notifications", label: L("Journal des notifications", "Notification log", "Registro de notificaciones", "سجل الإشعارات"), permission: core, table: notifications, include: ["id", "createdAt", "userId", "module", "type", "category", "resourceType", "resourceId", "title", "readAt"], searchColumns: ["type", "title"] }),
  tableExport({ id: "core.media", label: L("Inventaire des médias", "Media inventory", "Inventario de medios", "جرد الوسائط"), permission: core, table: mediaFiles, searchColumns: ["filename", "mimeType"] }),
  tableExport({ id: "core.approvals", label: L("Approbations", "Approvals", "Aprobaciones", "الموافقات"), permission: core, table: approvalRequests, searchColumns: ["module", "resourceType", "resourceId"] }),
  tableExport({ id: "core.searchQueries", label: L("Analytique de recherche", "Search analytics", "Analítica de búsqueda", "تحليلات البحث"), permission: { namespace: "search", action: "analytics" }, table: searchQueries, searchColumns: ["query"] }),
];
