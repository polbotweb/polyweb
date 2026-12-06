/** Données personnelles du module « shop » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { productLocks, productRevisions, products } from "@/modules/shop/schema";
import { carts, orders } from "@/modules/shop/schema/orders";
import { orderReturns } from "@/modules/shop/schema/returns";

export const shopPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "shop", table: carts, erase: "delete" },
  { module: "shop", table: orderReturns, erase: "retain", reason: "Pièce commerciale liée à une commande : conservation 10 ans." },
  { module: "shop", table: orders, erase: "retain", reason: "Pièce commerciale : conservation 10 ans (Code de commerce, art. L123-22)." },
  { module: "shop", table: productLocks, erase: "delete", export: false },
  { module: "shop", table: productRevisions, erase: "anonymize" },
  { module: "shop", table: products, erase: "anonymize" },
];
