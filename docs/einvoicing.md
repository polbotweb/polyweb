# Facturation électronique France 2026 (module `einvoicing`)

Polyweb intègre nativement la réforme française de la facturation électronique : ordonnance n° 2021-1190, article 91 de la loi de finances 2024, norme européenne EN 16931 et cycle de vie AFNOR XP Z12-012. Calendrier : réception obligatoire pour toutes les entreprises au 1er septembre 2026, émission et e-reporting pour les grandes entreprises et ETI à la même date, puis pour les PME et micro-entreprises au 1er septembre 2027.

Le module fonctionne pour un **utilisateur solo** (exemple : la Boulangerie Solitaire de Meythet), pour une **collectivité multi-organisations** (exemple : la Ville d'Annecy, ses associations et ses commerces) et pour les deux ensemble. Chaque organisation a sa propre configuration, ses propres identifiants et ses propres données, isolés par service et par Row-Level Security PostgreSQL.

Sommaire

1. Démarrage rapide par profil
2. Configuration pas à pas (réglages par organisation et valeurs par défaut)
3. Connecteurs : Sandbox, Chorus Pro, Peppol, plateformes agréées (Pennylane, Tiime, Kolecto, Esker, Cegid, personnalisée), Annuaire PPF
4. Formats : Factur-X, UBL 2.1, CII
5. Émission : brouillons validés en lot ou émission automatique
6. Cycle de vie AFNOR XP Z12-012
7. Réception des factures fournisseurs
8. E-reporting
9. Archivage probant 10 ans
10. Suivi côté client final
11. Supervision Super-Administrateur
12. Webhooks PA
13. Tâche planifiée
14. API, actions, événements et exports
15. Modèle de données et sécurité
16. Jeu de données Annecy
17. Tests et QA
18. Dépannage

---

## 1. Démarrage rapide par profil

### Utilisateur solo (indépendant, artisan, TPE)

1. Ouvrir le back-office de son organisation personnelle : `/fr/organizations/<slug>/admin/einvoicing` (exemple seedé : `perso-boulangerie-meythet`). Le module apparaît dans la barre latérale de l'organisation sous « Facturation électronique ».
2. Onglet **Réglages** : cocher « Activer », garder le connecteur **Sandbox** pour essayer sans identifiants, cliquer sur **Tester la connexion**.
3. Émettre une facture dans le module Ventes : un brouillon de facture électronique est créé et archivé automatiquement. En mode « Émission automatique à la validation », il est déposé tout de suite sur la plateforme.
4. Quand la plateforme agréée est choisie, sélectionner son preset (par exemple Tiime ou Pennylane), passer l'environnement en `production` et saisir la clé API ou les identifiants OAuth2.

### Administrateur d'organisation (commerce, association, direction municipale)

- Back-office dédié : `/fr/organizations/<slug>/admin/einvoicing`, avec les onglets **Transmissions**, **E-reporting**, **Annuaire PPF** et **Réglages**, et la fiche détaillée de chaque transmission.
- Droits : permission `einvoicing` (`read` pour consulter, `update` pour émettre, relever et régler). Les propriétaires et administrateurs d'organisation l'ont par défaut ; les rôles métier se règlent dans « Rôles » de l'organisation.
- Tout est réglé par organisation : connecteur, environnement, format, profil Factur-X, mode d'émission, e-reporting, durée d'archivage, identifiants.

### Comptable ou gestionnaire financier

- Onglet **Transmissions** : filtrer entrant ou sortant, cocher les brouillons et cliquer sur **Valider et émettre la sélection** ; **Relever les factures entrantes** importe les factures fournisseurs.
- Fiche transmission : historique horodaté des statuts AFNOR, motif éventuel de rejet ou de refus, synchronisation manuelle du statut, enregistrement d'un statut de traitement (approuvée, en litige, suspendue, refusée…), téléchargement de l'archive scellée.
- Encaissement : enregistrer le paiement dans Ventes passe automatiquement la transmission au statut `212` Encaissée.

### Client final

- Espace client `/fr/account` et page de paiement par lien signé : statut de la facture électronique et derniers événements AFNOR, en lecture seule, à l'heure de Paris.
- Ne sont jamais affichés : brouillons, transmissions en file d'attente, erreurs techniques, motifs internes, documents d'autres organisations.

### Super-Administrateur plateforme

- **Supervision globale** `/fr/admin/einvoicing/supervision` : volumes de transmissions, rejets et refus, état de configuration de chaque organisation.
- Les écrans d'administration restent strictement séparés du front public : aucune page publique n'est exposée par ce module.

### Développeur

- Cœur générique réutilisable : `src/core/einvoice/`. Module métier créé par `pnpm module:new` : `src/modules/einvoicing/`. Tous les services sont écrits avec Effect.
- Voir les sections 14 et 15 pour les points d'extension, le modèle de données et la sécurité.

---

## 2. Configuration pas à pas

Les réglages sont stockés dans `einvoice_settings` (une ligne par organisation, ou une ligne plateforme pour le mode sans organisation). Sans ligne enregistrée, les valeurs par défaut s'appliquent :

| Réglage | Valeur par défaut | Valeurs possibles |
| --- | --- | --- |
| Activé | non | oui / non |
| Connecteur | `sandbox` | `sandbox`, `chorus_pro`, `peppol`, `pdp_generic` |
| Preset plateforme agréée | `custom` | `custom`, `pennylane`, `tiime`, `kolecto`, `esker`, `cegid` |
| Environnement | `sandbox` | `sandbox`, `production` |
| Format préféré | `facturx` | `facturx`, `ubl`, `cii` |
| Profil Factur-X | `en16931` | `minimum`, `basic`, `en16931`, `extended` |
| Mode d'émission | `draft_batch` | `draft_batch`, `auto_on_validate` |
| E-reporting | activé, mensuel | `decadal` ou `monthly` |
| Durée d'archivage | 10 ans | nombre d'années (minimum légal 10) |
| Authentification PA | `bearer` | `none`, `api_key`, `bearer`, `oauth2_client_credentials` |

Étapes dans l'onglet **Réglages** :

1. Choisir le connecteur, puis l'environnement.
2. Renseigner les identifiants propres au connecteur (section 3). Un champ secret laissé vide conserve la valeur enregistrée ; une valeur saisie la remplace.
3. Choisir le format, le profil et le mode d'émission.
4. Régler l'e-reporting (activation et fréquence).
5. Enregistrer, puis **Tester la connexion** : le résultat indique le connecteur, l'environnement et la latence.

Les secrets (clé API, secret client OAuth2, secret webhook, mot de passe technique Chorus Pro) sont chiffrés en AES-256-GCM par `core/secrets` avant écriture. L'interface et les API n'exposent que des indicateurs « secret enregistré ».

---

## 3. Connecteurs

Tous les connecteurs implémentent l'interface Effect `PAProvider` (`src/core/einvoice/providers/types.ts`) : `submitInvoice`, `fetchStatus`, `fetchIncoming`, `submitEReporting`, `verifyWebhook`, `testConnection`. La fabrique `createPAProvider` choisit l'adaptateur selon le réglage de l'organisation.

### Sandbox

Simule une plateforme agréée complète (dépôt, statuts, factures entrantes, e-reporting) sans réseau. Idéal pour la démonstration, la formation et les tests. Si un secret webhook est configuré, la signature est vérifiée comme pour une vraie plateforme.

### Chorus Pro (B2G)

Pour facturer l'État, les collectivités et les établissements publics. Champs : identifiant client et secret OAuth2 PISTE, compte technique Chorus Pro (login et mot de passe), code service exécutant si l'acheteur l'exige. L'Annuaire PPF détecte automatiquement les entités publiques et recommande ce connecteur.

### Peppol Access Point

Envoi UBL 2.1 au profil Peppol BIS Billing 3.0. Champs : URL du point d'accès, authentification, identifiant participant Peppol (exemples : `0002:123456789` pour un SIREN, `0009:12345678900014` pour un SIRET).

### Plateformes agréées (PA / PDP générique)

Un adaptateur unique, piloté par preset, couvre les plateformes agréées du marché :

| Preset | URL bac à sable et production | Authentification par défaut |
| --- | --- | --- |
| Pennylane | préremplies | Bearer |
| Tiime | préremplies | OAuth2 client credentials |
| Kolecto | préremplies | OAuth2 client credentials |
| Esker | préremplies | Clé API |
| Cegid | préremplies | OAuth2 client credentials |
| Personnalisé | URL de base obligatoire | Bearer |

L'URL de base peut toujours être remplacée par organisation. L'authentification peut être forcée en clé API (en-tête `X-API-Key`), Bearer ou OAuth2 client credentials (jeton demandé sur le chemin du preset). Un réglage incomplet échoue avant tout appel réseau, avec un message explicite.

### Annuaire PPF

Onglet **Annuaire PPF** : recherche par SIREN (9 chiffres) ou SIRET (14 chiffres) avec contrôle de Luhn, plateforme de réception de l'acheteur, détection B2G. Les résultats sont mis en cache par organisation dans `einvoice_directory_cache`.

---

## 4. Formats

- **Factur-X / CII UN/CEFACT D16B** : PDF/A-3 avec XML embarqué `factur-x.xml`, profils Minimum, Basic, EN 16931 et Extended. Mentions France 2026 : SIREN de l'acheteur, adresse de livraison, nature de l'opération (BT-22 : biens, services ou mixte), option pour la TVA sur les débits.
- **UBL 2.1** : `Invoice` (380) et `CreditNote` (381), option Peppol BIS 3.0.
- **CII** seul : XML CII sans PDF.
- Lecture des factures entrantes CII et UBL (`parse.ts`), extraction du XML embarqué dans un PDF Factur-X (`extract.ts`).
- Validation EN 16931 avant toute émission (`validate.ts`) : règles BR et BR-CO, catégories de TVA, totaux. Les totaux recalculés doivent égaler ceux de la facture figée, sinon aucun XML n'est produit.


---

## 4 bis. Franchise en base de TVA (art. 293 B) et exonérations France / UE

Polyweb prend en charge nativement les régimes sans TVA collectée, dans le respect strict de la norme **EN 16931-1**, de la liste de codes **CEF VATEX** (Peppol BIS Billing 3.0) et des spécifications externes françaises (**DGFiP / AFNOR XP Z12-012 / FNFE-MPE Factur-X**).

| Régime / opération | Catégorie UNCL 5305 | Code CEF VATEX (BT-121) | Mention par défaut (BT-120 & PDF) | Identifiants vendeur / acheteur |
| --- | --- | --- | --- | --- |
| Franchise en base (micro-entreprise, EI, artisan) | `E` | `VATEX-FR-FRANCHISE` | `TVA non applicable, art. 293 B du CGI` | Vendeur sans n° TVA : BT-30 (`0002`, SIREN) + BT-32 (`FC`, SIREN), conforme **BR-E-02** |
| Exonération art. 261 CGI (collectivités, associations, enseignement, santé) | `E` | `VATEX-FR-CGI261-7`, `VATEX-FR-CGI261-4`, `VATEX-FR-CGI261-1`, `VATEX-FR-CGI261D-1..4` | `Exonération de TVA, art. 261-7 du CGI` (configurable par organisation) | BT-31 si n° TVA présent, sinon BT-30 (`0002`) + BT-32 (`FC`) |
| Livraison intracommunautaire B2B | `K` | `VATEX-EU-IC` | `Exonération de TVA, livraison intracommunautaire (art. 262 ter I du CGI)` | BT-31 vendeur et BT-48 acheteur obligatoires (**BR-IC-02**) |
| Exportation hors UE | `G` | `VATEX-EU-G` | `Exonération de TVA, exportation hors UE (art. 262 I du CGI)` | BT-31 vendeur obligatoire (**BR-G-02**) |
| Autoliquidation (UE ou domestique) | `AE` | `VATEX-EU-AE` ou `VATEX-FR-AE` | `Autoliquidation de la TVA par le preneur (art. 283-2 du CGI)` | BT-31 ou BT-32 vendeur + BT-48 acheteur (**BR-AE-02**) |
| Opération hors champ TVA | `O` | `VATEX-EU-O` | `Non soumis à la TVA (opération hors champ)` | Ni BT-31 vendeur ni BT-48 acheteur (**BR-O-02**) |

**Personnalisation par organisation :** dans l'onglet **Réglages**, la section « Exonérations de TVA et mentions légales » permet de choisir le code VATEX et le libellé exact pour chaque catégorie. Laissé vide, le module déduit automatiquement la valeur par défaut depuis le profil légal de l'organisation (`org_legal_profiles.vatRegime`).

**Sources normatives vérifiées :**
- EN 16931-1, règles métier `BR-E-02`, `BR-E-05`, `BR-E-10`, `BR-IC-02`, `BR-IC-05`, `BR-IC-10`, `BR-G-02`, `BR-G-05`, `BR-G-10`, `BR-AE-02`, `BR-AE-05`, `BR-AE-10`, `BR-O-02`, `BR-O-05`, `BR-O-10`, `BR-CO-26` (Peppol BIS Billing 3.0 UBL TC434 : `docs.peppol.eu/poacc/billing/3.0/rules/ubl-tc434/`).
- Liste officielle CEF VATEX (`docs.peppol.eu/poacc/billing/3.0/codelist/vatex/`).
- Code général des impôts : articles 293 B, 261, 262 I, 262 ter I, 275 et 283-2.

---

## 5. Émission

- **Brouillons validés en lot** (`draft_batch`, par défaut) : chaque facture ou avoir émis dans Ventes crée un brouillon de transmission, scellé (SHA-256) et archivé. Le comptable coche les brouillons et lance **Valider et émettre la sélection** ; le résultat liste les réussites et les échecs ligne par ligne.
- **Émission automatique à la validation** (`auto_on_validate`) : le brouillon est créé puis déposé immédiatement. En cas d'échec de la plateforme, il reste en brouillon et peut être réémis.
- Une facture n'est transmise qu'une fois : relancer la génération renvoie la transmission existante.
- Seuls les factures et avoirs numérotés sont éligibles.

---

## 6. Cycle de vie AFNOR XP Z12-012

| Code | Statut Polyweb | Signification |
| --- | --- | --- |
| | `DRAFT` | Brouillon généré et archivé |
| | `QUEUED` | En file d'émission |
| 200 | `DEPOSITED` | Déposée sur la plateforme |
| 202 | `AVAILABLE` | Mise à disposition de l'acheteur |
| 203 | `RECEIVED` | Prise en charge par l'acheteur |
| 205 | `APPROVED` | Approuvée |
| 206 | `PARTIALLY_APPROVED` | Approuvée partiellement |
| 207 | `DISPUTED` | En litige |
| 208 | `SUSPENDED` | Suspendue |
| 209 | `COMPLETED` | Complétée |
| 210 | `REFUSED` | Refusée |
| 211 | `PAYMENT_TRANSMITTED` | Paiement transmis |
| 212 | `PAID` | Encaissée (statut final) |
| 213 | `REJECTED` | Rejetée par la plateforme |

Les transitions sont contrôlées (`ALLOWED_LIFECYCLE_TRANSITIONS`) : par exemple une facture encaissée ne peut plus changer de statut, une facture rejetée ou refusée peut repartir en brouillon après correction. Chaque transition est journalisée dans `einvoice_status_events` avec son acteur (utilisateur, système, webhook PA, tâche planifiée).

---

## 7. Réception des factures fournisseurs

**Relever les factures entrantes** (ou la tâche planifiée) interroge la plateforme, archive chaque facture avec son empreinte SHA-256 et crée un brouillon de facture fournisseur dans le module Achats (`purchasing`), relié à la transmission entrante.

---

## 8. E-reporting

- Flux : transactions B2C (`b2c_transactions`), B2B international (`b2b_international`), encaissements (`payment_collection`).
- Fréquence par organisation : décadaire ou mensuelle.
- Onglet **E-reporting** : choisir le flux et la période, générer le lot (XML et empreinte SHA-256, ventilation par taux de TVA), puis le transmettre. Statuts : `DRAFT`, `VALIDATED`, `SUBMITTED`, `ACCEPTED`, `REJECTED`.

---

## 9. Archivage probant

Factures émises, factures reçues et lots e-reporting sont scellés dans le stockage privé avec leur empreinte SHA-256 (10 ans par défaut, réglable à la hausse). Le téléchargement `GET /api/einvoicing/archive/[id]` vérifie les droits de l'organisation et l'intégrité de l'empreinte. Côté RGPD, `privacy.ts` conserve les pièces comptables pendant la durée légale (article L123-22 du Code de commerce).

---

## 10. Suivi côté client final

`customer.service.ts` construit un résumé public en lecture seule à partir des seules transmissions sortantes émises pour les documents accessibles au client. Il est affiché dans l'espace client et sur la page de paiement par lien signé. Un test d'intégration vérifie l'isolation entre organisations.

---

## 11. Supervision Super-Administrateur

`/fr/admin/einvoicing/supervision` agrège pour chaque organisation : activation, connecteur, environnement, volumes par statut, rejets et refus. Réservé aux administrateurs plateforme.

---

## 12. Webhooks PA

- URL à déclarer auprès de la plateforme : `POST /api/einvoicing/webhook/<organizationId>` (`platform` pour le mode sans organisation).
- Signature obligatoire : HMAC-SHA256 hexadécimal du corps brut avec le secret webhook de l'organisation, dans l'en-tête `X-Einvoice-Signature` ou `X-Signature-256` (préfixe `sha256=` accepté). Comparaison à temps constant.
- Sans secret webhook configuré, tout webhook est refusé.
- Corps JSON : `{ "externalId": "…", "afnorCode": "203", "status": "RECEIVED", "reasonCode": "…", "reasonMessage": "…", "eventId": "…" }`. `afnorCode` prime sur `status`.
- Réponses : `200` (`processed: true` si une transmission de l'organisation a été mise à jour), `401` `unauthorized`, `400` `bad_request`, `500` `internal_error`. Aucun détail interne n'est renvoyé.

Exemple de signature (Node.js) :

```js
import { createHmac } from "node:crypto";
const signature = "sha256=" + createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
```

---

## 13. Tâche planifiée

`POST /api/cron/einvoicing` (toutes les heures à la minute 20, UTC, authentifiée par `CRON_SECRET`) synchronise les statuts des transmissions ouvertes et relève les factures entrantes de chaque organisation activée. Elle est déclarée dans `src/core/scheduling/jobs.ts` ; `pnpm cron:generate` produit `vercel.json`, la crontab, les timers systemd et `docs/cron.md`.

---

## 14. API, actions, événements et exports

- Actions Astro `actions.einvoicing.*` : `getSettings`, `saveSettings`, `testConnection`, `createDraftFromSales`, `emit`, `emitBatch`, `syncStatus`, `recordStatus`, `pullIncoming`, `lookupDirectory`, `generateEReporting`, `submitEReporting`. Toutes vérifient la permission `einvoicing` de l'organisation courante.
- Endpoints : `/api/einvoicing/webhook/[orgId]`, `/api/einvoicing/archive/[id]`, `/api/cron/einvoicing`.
- Événements : `einvoicing.status_changed`, `einvoicing.ereporting_submitted` (déclarés par l'API publique du module, utilisables par les webhooks sortants et les plugins).
- Exports : `einvoicing.transmissions` et `einvoicing.ereporting` dans le registre d'exports (CSV, JSON).
- Intégrations : Ventes (création du brouillon à l'émission, statut encaissé au paiement), Achats (factures entrantes), Banque, Confidentialité.

---

## 15. Modèle de données et sécurité

Tables (schéma Drizzle, baseline unique `0000_baseline.sql`, RLS activée et forcée) : `einvoice_settings`, `einvoice_transmissions`, `einvoice_status_events`, `ereporting_batches`, `einvoice_directory_cache`.

- Isolation : filtre `organizationId` dans chaque requête de service et politiques RLS PostgreSQL.
- Secrets chiffrés au repos, jamais renvoyés en clair.
- Webhooks signés obligatoires, réponses d'erreur sans détail interne.
- Journal : chaque émission, validation en lot, transition, webhook et e-reporting est tracé.

---

## 16. Jeu de données Annecy

`pnpm db:seed` fournit trois profils réalistes :

| Organisation | Connecteur et preset | Format | Mode | E-reporting |
| --- | --- | --- | --- | --- |
| Mairie d'Annecy | Sandbox, personnalisé | Factur-X | brouillons en lot | mensuel |
| Librairie des Arcades Sainte-Claire | Sandbox, preset Pennylane | UBL | brouillons en lot | décadaire |
| Boulangerie Solitaire de Meythet (solo) | Sandbox, preset Tiime | Factur-X | émission automatique | mensuel |

S'y ajoutent des transmissions sortantes et entrantes avec leurs événements AFNOR, des lots e-reporting, le cache annuaire, et des factures de vente avec leurs lignes, dont une facture de la Librairie à la Mairie (TVA 5,5 % et 20 %, acheteur public SIREN 200063402).

---

## 17. Tests et QA

- Unitaires : `tests/unit/einvoice-core-2026.test.ts` (profils Factur-X, UBL, avoirs, AFNOR, e-reporting, tous les connecteurs, annuaire), `tests/unit/einvoice-connectors-2026.test.ts` (HMAC, fabrique, presets, cycle exhaustif), `tests/unit/core/einvoice*.test.ts` (validation, PDF/A-3).
- Intégration : `tests/integration/einvoicing.test.ts` (secrets chiffrés, isolation, annuaire, cycle complet), `einvoicing-customer.test.ts` (suivi client), `einvoicing-webhook-auto.test.ts` (webhook signé, émission automatique).
- E2E et accessibilité : `tests/e2e/einvoicing-admin.spec.ts` (parcours back-office et supervision, axe-core WCAG 2.1 AA), Pa11y et Lighthouse sur les pages d'organisation et de supervision dans les 4 langues.
- Commande complète : `pnpm qa`.

---

## 18. Dépannage

| Symptôme | Cause probable | Action |
| --- | --- | --- |
| « Le document doit être émis et numéroté » | Facture encore en brouillon dans Ventes | Émettre la facture |
| Erreur `EN 16931 BR-16` | Facture sans ligne | Ajouter au moins une ligne |
| Erreur `BR-S-02` | Numéro de TVA du vendeur absent du profil légal | Renseigner le numéro de TVA dans le profil légal de l'organisation |
| Webhook en `401` | Secret webhook absent ou différent | Enregistrer le même secret côté Polyweb et côté plateforme |
| « Clé API PA requise » ou « clientId / clientSecret requis » | Authentification incomplète | Compléter les identifiants du connecteur |
| Brouillon resté en `DRAFT` en mode automatique | Plateforme indisponible lors de l'émission | Réémettre depuis l'onglet Transmissions |
