# Imports (core/imports)

Imports **de données de référence seulement** (décidé : contacts et sociétés CRM, fournisseurs,
produits et prix, services, catégories, taux de TVA, plan de comptes). Pas d'import de factures,
d'écritures ni de lignes bancaires : ces flux ont leurs propres canaux (e-factures, import bancaire,
intégrité comptable).

## Parcours (`/{lang}/admin/imports`, `/{lang}/organizations/<slug>/imports`)

1. **Fichier** CSV, XLSX ou ODS (20 Mo max). Lecteur XLSX/ODS écrit à la main, lecture seule,
   protections anti zip-bomb et XXE (`core/xml`), mêmes plafonds que l'écriture.
2. **Correspondance des colonnes** (suggérée depuis les en-têtes, mémorisable par org).
3. **Simulation** : exactement le code réel, dans une transaction volontairement annulée ;
   erreurs ligne à ligne et rapport CSV téléchargeable.
4. **Application** par lots transactionnels, idempotente sur clé naturelle (`id`, SKU, e-mail…) ;
   au-delà du seuil (`imports.approvalThreshold`, défaut 1 000 lignes) : approbation
   (`core/approvals`, jamais par le demandeur). Audit par lot.
5. **Annulation** du dernier import appliqué d'une entité (ordre inverse, une transaction).

Le format « Aller-retour (réimportable) » d'un export produit directement un fichier réimportable.

## Permissions

`imports:run` (déposer / simuler / appliquer, plus la permission de création du module),
`imports:approve`, `imports:read` (historique de l'org), `imports:settings`.

## Développeur

Déclarer `import: tableImport({ table, permission, columns, required, naturalKey, derive? })` sur
l'export correspondant (`src/modules/<m>/imports.ts`). Tests : `tests/integration/exports-search.test.ts`.
