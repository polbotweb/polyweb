/** Exports blog (E12) — articles, catégories, commentaires. */
import { L } from "@/core/exports/labels";
import { tableExport, translatedField, viaParent } from "@/core/exports/table";
import { ADMIN_LISTS } from "@/lib/admin/list-registry";
import { blogCategories, blogComments, blogPosts } from "@database/schemas/blog.schema";

const permission = { namespace: "blog", action: "export" } as const;

export const blogExports = [
  tableExport({ id: "blog.posts", label: L("Articles", "Posts", "Artículos", "المقالات"), permission, table: blogPosts, list: ADMIN_LISTS["blog-post"]!.definition, computed: { title: { sql: translatedField("blog_post_translations", "post_id", blogPosts.id, "title") } }, searchColumns: ["slug"] }),
  tableExport({ id: "blog.categories", label: L("Catégories du blog", "Blog categories", "Categorías del blog", "فئات المدونة"), permission, table: blogCategories, computed: { name: { sql: translatedField("blog_category_translations", "category_id", blogCategories.id, "name") } } }),
  tableExport({ id: "blog.comments", label: L("Commentaires du blog", "Blog comments", "Comentarios del blog", "تعليقات المدونة"), permission, table: blogComments, tenant: viaParent(blogComments.postId, blogPosts, blogPosts.id, blogPosts.organizationId), searchColumns: ["content", "guestName"] }),
];
