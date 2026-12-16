/** Exports boutique (E12) — produits, variantes et prix, commandes, lignes, retours, remboursements, stocks. */
import { sql } from "drizzle-orm";
import { L } from "@/core/exports/labels";
import { tableExport, viaParent } from "@/core/exports/table";
import { ADMIN_LISTS } from "@/lib/admin/list-registry";
import { refunds } from "@database/schemas/refunds.schema";
import { products, productVariants } from "@/modules/shop/schema";
import { orderLines, orders } from "@/modules/shop/schema/orders";
import { orderReturns } from "@/modules/shop/schema/returns";
import { logisticsItems } from "@/modules/logistics/schema";
import { productImport, variantImport } from "@/modules/shop/imports";

const permission = { namespace: "shop", action: "export" } as const;

export const shopExports = [
  tableExport({ id: "shop.products", label: L("Produits", "Products", "Productos", "المنتجات"), permission, table: products, list: ADMIN_LISTS.product!.definition, import: productImport }),
  tableExport({
    id: "shop.variants", label: L("Variantes et prix", "Variants and prices", "Variantes y precios", "المتغيرات والأسعار"), permission, table: productVariants,
    tenant: viaParent(productVariants.productId, products, products.id, products.organizationId),
    computed: { productTitle: { sql: sql`(select p.title from products p where p.id = ${productVariants.productId})` } }, searchColumns: ["sku"], import: variantImport,
  }),
  tableExport({ id: "shop.orders", label: L("Commandes", "Orders", "Pedidos", "الطلبات"), permission, table: orders, exclude: ["taxBreakdown"], searchColumns: ["number", "email", "customerName"] }),
  tableExport({
    id: "shop.orderLines", label: L("Lignes de commandes", "Order lines", "Líneas de pedidos", "بنود الطلبات"), permission, table: orderLines, dateColumn: false,
    tenant: viaParent(orderLines.orderId, orders, orders.id, orders.organizationId),
    computed: { orderNumber: { sql: sql`(select o.number from orders o where o.id = ${orderLines.orderId})` }, currency: { sql: sql`(select o.currency from orders o where o.id = ${orderLines.orderId})`, default: false } },
    searchColumns: ["sku", "description"],
  }),
  tableExport({ id: "shop.returns", label: L("Retours", "Returns", "Devoluciones", "المرتجعات"), permission, table: orderReturns, searchColumns: ["number"] }),
  tableExport({ id: "shop.refunds", label: L("Remboursements", "Refunds", "Reembolsos", "المبالغ المستردة"), permission, table: refunds, searchColumns: ["reference"] }),
  tableExport({
    id: "shop.stock", label: L("Stocks", "Stock levels", "Existencias", "المخزون"), permission, table: logisticsItems,
    computed: { onHand: { sql: sql`(select coalesce(sum(m.delta), 0)::int from logistics_stock_movements m where m.item_id = ${logisticsItems.id})`, type: "int" } },
    searchColumns: ["sku", "name"],
  }),
];
