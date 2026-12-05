/** Exports cours (E12) — cours et leçons. */
import { sql } from "drizzle-orm";
import { L } from "@/core/exports/labels";
import { tableExport, translatedField, viaParent } from "@/core/exports/table";
import { ADMIN_LISTS } from "@/lib/admin/list-registry";
import { courseLessons, courses } from "@/modules/courses/schema";

const permission = { namespace: "courses", action: "export" } as const;

export const coursesExports = [
  tableExport({ id: "courses.courses", label: L("Cours", "Courses", "Cursos", "الدورات"), permission, table: courses, list: ADMIN_LISTS.course!.definition }),
  tableExport({
    id: "courses.lessons", label: L("Leçons", "Lessons", "Lecciones", "الدروس"), permission, table: courseLessons,
    tenant: viaParent(courseLessons.courseId, courses, courses.id, courses.organizationId),
    computed: { courseTitle: { sql: sql`(select c.title from courses c where c.id = ${courseLessons.courseId})` }, lessonTitle: { sql: translatedField("course_lesson_translations", "lesson_id", courseLessons.id, "title") } },
  }),
];
