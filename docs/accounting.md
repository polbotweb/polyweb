# Comptabilité générale & Export FEC officiel (art. A47 A-1 LPF)

Le module **Comptabilité générale** (`accounting`) dote Polyweb d'une comptabilité complète en partie double, multi-organisations, cloisonnée par **Row-Level Security (RLS) PostgreSQL**, conforme au **Plan Comptable Général (PCG France)**, au règlement associatif **ANC n° 2018-06**, à l'instruction budgétaire et comptable **M57** des collectivités territoriales, et à la norme **FEC** définie par l'**article A47 A-1 du Livre des procédures fiscales (LPF)**.

Toutes les pages du module sont strictement réservées au back-office (admin d'organisation `/{lang}/organizations/{slug}/admin/accounting/*` et Super-Admin `/{lang}/admin/accounting/*`). Aucune page publique n'est exposée.

---

## 1. Guide de démarrage par profil

### Artisan / Micro-entrepreneur solo (ex. Boulangerie de Meythet)
1. Ouvrir **Comptabilité → Plan comptable** et appliquer le référentiel **Micro-entrepreneur / Artisan solo (Franchise 293 B)** (`pcg_micro`).
2. Le régime TVA passe automatiquement en **Franchise en base de TVA (art. 293 B du CGI — code CEF `VATEX-FR-FRANCHISE`)** : aucune TVA n'est imputée sur les ventes ni déduite sur les achats (les factures d'achat sont passées TTC en charges).
3. Cliquer sur **Synchroniser les écritures** depuis le tableau de bord pour imputer automatiquement les ventes, encaissements et achats.
4. Exporter le FEC annuel (`<SIREN>FEC<AAAAMMJJ>.txt`) depuis **Export FEC**.

### Société commerciale (SAS, SARL, SA, EURL — ex. Librairie des Arcades)
1. Sélectionner le référentiel **PCG Entreprise** (`pcg_company`), classes 1 à 7 complètes.
2. Configurer le régime de TVA (**Réel normal CA3** ou **Réel simplifié CA12**) et la périodicité dans **Paramètres**.
3. Laisser l'imputation automatique générer les écritures `VE`, `HA`, `BQ` depuis `sales`, `shop`, `purchasing` et `banking`.
4. Utiliser **Lettrage tiers** (automatique ou manuel) sur les comptes `411` Clients et `401` Fournisseurs.
5. Préparer la déclaration dans **TVA (CA3 / CA12)**, valider et générer automatiquement l'OD de liquidation (`44571` / `44566` / `44562` → `44551` TVA à décaisser ou `44567` Crédit de TVA).
6. En fin d'exercice, clôturer depuis **Exercices & clôture** : le système vérifie l'absence de brouillons, l'équilibre de la balance, génère l'écriture de résultat (`120000` / `129000`), crée l'exercice N+1 avec les **À-Nouveaux (`AN`)** et archive le **FEC officiel SHA-256**.

### Association loi 1901 (ex. Les Rameurs du Thiou)
1. Appliquer le référentiel **Association (ANC 2018-06)** (`pcg_association`) : fonds associatifs (`102` / `103`), fonds dédiés (`194`), subventions à recevoir (`441`), cotisations (`756`), dons et mécénat (`754`), subventions d'exploitation (`740`).
2. Régime TVA par défaut : **Exonéré (art. 261 CGI)** (modifiable si secteur lucratif partiel).

### Collectivité territoriale / Commune (ex. Mairie d'Annecy)
1. Appliquer le référentiel **M57 Collectivité** (`m57_collectivity`) : compte au Trésor (`515000`), dotation (`102100`), titres de recettes (`411`), mandats (`401`), subventions aux associations (`657400`), DGF (`741000`), fiscalité locale (`731000`).
2. Suivre les axes analytiques configurables par organisation (Culture, Voirie, Vie Associative, Écoles).

### Comptable & Expert-comptable externe
- Le rôle métier **Comptable** (`general.comptable`) dispose des permissions `accounting: ["read", "manage", "post", "close", "export"]`.
- Un membre d'organisation avec un rôle personnalisé en lecture + export (`accounting: ["read", "export"]`) agit comme **Expert-comptable externe** : accès au Grand Livre, Balance, Bilan, Compte de résultat, vérification de la chaîne SHA-256 et téléchargement FEC sans pouvoir modifier les écritures.

### Super-Admin plateforme
- Vue transverse `/{lang}/admin/accounting/supervision` : synthèse par organisation (SIREN, référentiel PCG/M57, régime TVA, exercices ouverts/clos, écritures validées/brouillons, statut du dernier FEC).

---

## 2. Architecture technique (cœur générique + module)

### Cœur générique `src/core/accounting/` (pur, Effect)
- `presets.ts` : 4 plans comptables complets (`pcg_company`, `pcg_micro`, `pcg_association`, `m57_collectivity`).
- `chart.ts` : 19 rôles comptables, 6 journaux par défaut (`VE`, `HA`, `BQ`, `OD`, `AN`, `CL`), validation et séquence de lettrage alphabétique (`AA`, `AB`, …).
- `schema.ts` : tables partagées `accounting_accounts` et `accounting_settings` (réglages "prêt-à-porter sur mesure" par organisation).
- `fec.ts` : générateur et validateur FEC officiel conforme **art. A47 A-1 LPF** (18 colonnes réglementaires, séparateur pipe `|` ou tabulation `\t`, encodage UTF-8 ou ISO 8859-15 Latin-9, format de nom `<SIREN>FEC<AAAAMMJJ>.txt`, contrôle Luhn SIREN, contrôle d'équilibre par écriture, ordre chronologique de validation, SHA-256).
- `reports.ts` : moteur pur des états financiers (**Balance générale**, **Grand Livre général & auxiliaire**, **Balance âgée 411/401**, **Compte de résultat Classes 6/7**, **Bilan Classes 1–5 + Résultat net** avec invariant `Total Actif === Total Passif`, **Préparation TVA CA3/CA12/293 B/Exonéré**, chaîne cryptographique **SHA-256** `computeEntryHash`).

### Module `src/modules/accounting/` (créé via `pnpm module:new`)
- **7 tables Drizzle** (toutes avec `organization_id` → RLS PostgreSQL automatique via `04-rls.sql`, baseline unique `0000_baseline.sql`) :
  - `fiscal_years` (exercices `OPEN` / `CLOSING` / `CLOSED`, liens `closing_entry_id` / `opening_entry_id`, `fec_sha256`)
  - `accounting_periods` (périodes mensuelles `OPEN` / `LOCKED`)
  - `accounting_entries` (en-têtes en partie double, numérotation continue sans trou via `core/numbering`, `prev_hash` / `entry_hash` SHA-256)
  - `accounting_lines` (débit/crédit en `bigint` unités mineures, auxiliaire, lettrage, axe analytique, échéance)
  - `accounting_od_templates` (modèles d'OD : paie, amortissements, provisions)
  - `vat_declarations` (préparations et validations CA3 / CA12 / Franchise 293 B / Exonéré)
  - `fec_exports` (historique probant des FEC générés avec SHA-256 et rapport de conformité)
- **Services 100 % Effect** (`src/modules/accounting/services/`) : `fiscal-year.service.ts`, `entry.service.ts`, `lettrage.service.ts`, `imputation.service.ts`, `reports.service.ts`, `vat.service.ts`, `fec.service.ts`, `supervision.service.ts`.
- **Imputation automatique idempotente** (`source_module` + `source_id`) : `sales_documents`, `sales_payments`, `orders`, `refunds`, `purchasing_invoices`, `bank_ledger_entries`, plus abonnement au bus d'événements `core/events`.
- **Inaltérabilité LPF** : toute écriture `POSTED` est verrouillée (suppression et modification refusées), scellée par chaîne SHA-256 vérifiable à tout moment ; toute correction passe par une **extourne** (écriture miroir).
- **API & Sécurité** :
  - Actions Astro `actions.accounting.*` protégées par `requireAccountingPermission` (`read`, `manage`, `post`, `close`, `export`, `settings`).
  - Route téléchargement FEC authentifiée `GET /api/accounting/fec/[id]?orgId=...` avec en-têtes `X-FEC-SHA256`, `X-FEC-Status` et `Cache-Control: private, no-store`.
  - API publique v1 déclarée (`accounting-entries`, scope `accounting:read`).
  - Audit complet dans `audit_log` dans la même transaction SQL.
  - RGPD : conservation légale 10 ans (C. com. art. L123-22, LPF art. L102 B).
- **i18n** : traductions complètes en **français (`fr`)**, **anglais (`en`)**, **espagnol (`es`)** et **arabe (`ar`, RTL)**.

---

## 3. Seed Annecy (données de démonstration cohérentes)

Fichiers `src/database/data/117*-annecy-accounting-*.data.ts` :
- **Mairie d'Annecy** : M57, exonérée art. 261, exercice 2025 clôturé + exercice 2026 ouvert avec À-Nouveaux (`AN`), titres de recettes, PayFiP, mandats, lettrage `AA`, FEC archivé.
- **Boulangerie Solitaire de Meythet (Solo)** : Micro-entrepreneur `pcg_micro`, franchise en base de TVA art. 293 B, ventes/règlements/achats TTC sans TVA, déclaration `FRANCHISE_293B`.
- **Librairie des Arcades Sainte-Claire** : Société `pcg_company`, TVA réelle normale 20 %, factures/achats/règlements, lettrage `AA`, modèles d'OD (paie, amortissement), déclaration CA3 validée, FEC archivé.
- **Association Les Rameurs du Thiou** : `pcg_association` (ANC 2018-06), cotisations adhérents (`756000`), subvention Mairie (`441000` / `740000`).

---

## 4. Tests et vérification

- **Tests unitaires** : `pnpm exec vitest run tests/unit/accounting-core.test.ts` (presets, FEC 18 colonnes pipe/tab UTF-8/ISO-8859-15, validateur LPF, états financiers, équilibre Bilan, CA3/CA12/293 B, SHA-256).
- **Tests d'intégration PostgreSQL** : `pnpm exec vitest run tests/integration/accounting.test.ts` (cycle complet + clôture + À-Nouveaux + isolation multi-tenant).
- **Tests E2E Playwright** : `pnpm exec playwright test tests/e2e/accounting.spec.ts`.
- **Galerie de captures** : `pnpm screenshots:generate --module=accounting`.
