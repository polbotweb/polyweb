/** Exports formations (E12) — formations et cours associés. */
import { sql } from "drizzle-orm";
import { L } from "@/core/exports/labels";
import { tableExport, viaParent } from "@/core/exports/table";
import { ADMIN_LISTS } from "@/lib/admin/list-registry";
import { formations } from "@/modules/formations/schema";
import { formationCourses } from "@/modules/courses/schema";

const permission = { namespace: "formations", action: "export" } as const;

export const formationsExports = [
  tableExport({ id: "formations.formations", label: L("Formations", "Training programs", "Formaciones", "البرامج التدريبية"), permission, table: formations, list: ADMIN_LISTS.formation!.definition }),
  tableExport({
    id: "formations.courses", label: L("Cours des formations", "Program courses", "Cursos de las formaciones", "دورات البرامج"), permission, table: formationCourses,
    keys: ["formationId", "courseId"], dateColumn: false,
    tenant: viaParent(formationCourses.formationId, formations, formations.id, formations.organizationId),
    computed: { formationTitle: { sql: sql`(select f.title from formations f where f.id = ${formationCourses.formationId})` }, courseTitle: { sql: sql`(select c.title from courses c where c.id = ${formationCourses.courseId})` } },
  }),
];
