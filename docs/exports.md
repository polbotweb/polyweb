# Exports (core/exports)

Moteur d'export **unique** pour tous les modules : CSV, Excel (XLSX), OpenDocument (ODS), JSON,
NDJSON et archive ZIP multi-fichiers. Écrivains XLSX/ODS/ZIP écrits à la main sur `node:zlib`
(décision D1 : **aucune dépendance**), sorties en flux (mémoire constante).

## Pour l'utilisateur métier / comptable

- Bouton **« Exporter (N) »** sur les listes admin (ventes, achats, CRM, logistique, réservations,
  boutique, commandes, retours, fiscalité, événements, cours, formations) : exporte **les filtres
  affichés** (revalidés côté serveur contre la définition de la liste, valeurs inconnues ignorées).
- Page **Exports** (`/{lang}/admin/exports`, `/{lang}/organizations/<slug>/exports`) : nouvel export,
  modèles (« Complet », « Compact », « Aller-retour (réimportable) », « Comptable » pour la compta),
  historique (relance, annulation, téléchargement), exports planifiés, réglages.
- Petit volume (≤ `syncMaxRows`, défaut 5 000 lignes) : téléchargement immédiat. Au-delà, ou pour
  une archive ZIP : job **asynchrone** automatique, notification in-app + e-mail **avec lien**.
- Formats régionaux par langue : séparateur (`;` `,` tab `|`), encodage (UTF-8 BOM par défaut,
  UTF-8, Windows-1252, ISO-8859-15, UTF-16 LE), décimale, milliers, dates, fuseau, chiffres
  arabo-indiens, montants en une colonne ou montant + devise, booléens. Feuille **RTL** en arabe.

## Pour l'admin d'organisation (réglages, `exports:settings`)

`export_settings.config` (JSON validé, toute valeur hors bornes revient au défaut) :
format par défaut, fuseau, formats par langue, seuils synchrones (lignes / octets), plafonds
(lignes, octets, jobs simultanés — défaut 2 —, créations/heure), expiration des fichiers (1 h–30 j,
défaut 7 j), téléchargements max, pièces jointes e-mail (**désactivées par défaut**), destinataires
externes (**non par défaut**), politique PII (`omit` / `mask` / `pseudonymize` / `allow`), rétention
des métadonnées, exports désactivés, **API** (`api.enabled`, désactivée par défaut), échecs avant
désactivation d'une planification (défaut 5), imports (activés, plafond, seuil d'approbation, lots).

## Sécurité, vie privée, audit (DPO)

- Permission `<module>:export` par jeu de données + `exports:pii` pour les colonnes sensibles
  (`personal`, `financial`) ; sans elle, colonnes omises / masquées / pseudonymisées selon l'org.
- **Anti-injection centralisée** (`sanitize.ts`) : cellule texte commençant par `= + - @ tab CR`
  préfixée `'` (exemptions : nombre typé, téléphone `+33 …`) ; caractères de contrôle et marques
  bidi retirés ; 32 767 caractères max. XLSX/ODS : cellules chaîne, jamais de formule.
- Organisation **toujours tirée de la session** ; isolation testée depuis le registre (SQL compilé
  de chaque export + exécution réelle sur deux organisations).
- Téléchargement : jeton HMAC (domaine `polyweb:export-download`, job + utilisateur + expiration)
  **ET** session du même utilisateur **ET** re-contrôle de permission ; `nosniff`, `no-store`.
- Messagerie privée : jamais exportée. Limiteurs de débit sur toutes les routes.
- `audit_log` : demande, fin, échec, téléchargement, modèles, planifications, réglages — entité,
  format, filtres (clés), colonnes, lignes, SHA-256, drapeau PII ; **jamais les données**.

## Exports historiques (URL et sortie inchangées)

Les 5 anciens générateurs passent par `core/exports/legacy-csv` (dialectes figés octet pour octet,
anti-injection désormais partout) : banque (`;`, BOM), journal d'audit d'organisation (`,`, BOM,
guillemets), soumissions de formulaires, CSV comptable générique, `/api/audit-export` hérité (`,`,
LF). Le FEC reste un format réglementaire à part.

## API v1 (`/api/v1/exports`)

Désactivée par défaut (réglage `api.enabled`). Jeton d'API du site de l'organisation :
`exports:read` (catalogue `GET`, statut `?job=<id>`, liste `?jobs=1`, fichier `?job=<id>&download=1`)
et `exports:run` (`POST { exportId, format, filters, columns, locale }` → 202 + `jobId`). Toujours
asynchrone ; le job s'exécute pour le **créateur du jeton**, dont les permissions sont re-contrôlées
à chaque appel (compte banni ou rétrogradé → refus).

## Exploitation

- `POST /api/cron/exports` (chaque minute, `CRON_SECRET`) : jobs asynchrones (bail + `SKIP LOCKED`,
  3 reprises avec backoff), planifications, imports en file, purge des fichiers expirés.
- Fichiers dans `PrivateStorage` (local ou S3, jamais public). Tables (migration 0059, avec `down`) :
  `export_settings`, `export_templates`, `export_jobs`, `export_schedules`, `import_jobs`, `import_mappings`.

## Pour le développeur

Déclarer les exports d'un module dans `src/modules/<m>/exports.ts` (gabarit généré par
`pnpm module:new`, inscrit automatiquement dans `src/modules/exports.ts`) :

```ts
export const crmExports = [
  tableExport({ id: "crm.contacts", label: L("Contacts", "Contacts", "Contactos", "جهات الاتصال"),
    permission: { namespace: "crm", action: "export" }, table: crmContacts, list: ADMIN_LISTS["crm-contact"]?.definition }),
];
```

`tableExport` dérive les colonnes de la table (secrets exclus), la portée tenant (`organizationId`
ou `viaParent`), la lecture keyset, le compte borné et le SQL inspectable. Libellés 4 langues
obligatoires (test de contrat). Bouton de liste : `<ExportButton exportIds={[…]} … />`.

Tests : `tests/unit/exports/*`, `tests/integration/exports-search*.test.ts`.
