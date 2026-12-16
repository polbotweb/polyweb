/** Imports boutique (E14) — produits (clé : slug) et variantes / prix (clé : SKU, produit vérifié dans l'org). */
import { sql } from "drizzle-orm";
import { tableImport } from "@/core/imports/table";
import { products, productVariants } from "@/modules/shop/schema";

const permission = { namespace: "shop", action: "update" } as const;
const orgProducts = (organizationId: string | null) => sql`${products.organizationId} ${organizationId === null ? sql`is null` : sql`= ${organizationId}`}`;

export const productImport = tableImport({ table: products, permission, columns: ["slug", "title", "status"], required: ["slug", "title"], naturalKey: ["slug"], defaults: () => ({ status: "DRAFT" }) });

export const variantImport = tableImport({
  table: productVariants, permission,
  columns: ["sku", "productId", "price", "currency", "position", "available"], required: ["sku", "productId", "price", "currency"], naturalKey: ["sku"],
  tenant: (ctx) => sql`${productVariants.productId} in (select id from products where ${orgProducts(ctx.organizationId)})`,
  parents: [{ key: "productId", table: products, id: products.id, tenant: (ctx) => orgProducts(ctx.organizationId) }],
});
