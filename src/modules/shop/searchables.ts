/** Recherche globale admin — boutique (S2) : commandes (n°, client, e-mail), retours. */
import { L } from "@/core/exports/labels";
import { adminPath, defineSearchable } from "@/core/search/searchable";
import { orders } from "@/modules/shop/schema/orders";
import { orderReturns } from "@/modules/shop/schema/returns";

export const shopSearchables = [
  defineSearchable({
    entity: "shop.order", label: L("Commandes", "Orders", "Pedidos", "الطلبات"), table: orders, permission: "shop:read",
    title: orders.number, subtitle: orders.customerName, keys: [orders.number, orders.email, orders.phone], tags: orders.city,
    status: orders.status, path: adminPath("/admin/orders/", orders.id), sensitive: true, icon: "shopping-bag",
  }),
  defineSearchable({
    entity: "shop.return", label: L("Retours", "Returns", "Devoluciones", "المرتجعات"), table: orderReturns, permission: "shop:read",
    title: orderReturns.number, subtitle: orderReturns.reason, keys: [orderReturns.number], body: orderReturns.customerNote,
    status: orderReturns.status, path: adminPath("/admin/returns/", orderReturns.id), icon: "undo-2",
  }),
];
