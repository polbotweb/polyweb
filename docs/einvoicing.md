# Facturation électronique France 2026 (module `einvoicing`)

Polyweb intègre nativement la réforme française de la facturation électronique (ordonnance n° 2021-1190, loi de finances 2024 art. 91, norme européenne EN 16931 et cycle de vie AFNOR XP Z12-012). Le module fonctionne aussi bien pour un **utilisateur solo** (ex. un boulanger indépendant) que pour une **collectivité multi-organisations** (ex. la Ville d'Annecy, ses directions et ses commerces locaux), avec coexistence complète et isolation stricte des données par organisation.

---

## 1. Vue d'ensemble par profil

### Utilisateur solo (indépendant, artisan, TPE)
- Accès direct dans le back-office global : `/fr/admin/einvoicing`.
- Mode par défaut **Prêt-à-porter** : connecteur **Sandbox** actif immédiatement pour tester sans identifiants externes, puis bascule en un clic vers la Plateforme Agréée (PA / PDP), Chorus Pro (B2G) ou Peppol.
- Génération automatique d'un **brouillon de facture électronique** (Factur-X EN 16931, UBL 2.1 ou CII UN/CEFACT D16B) dès la validation d'une facture de vente, ou émission immédiate si l'option **Émission automatique à la validation** est activée.
- Suivi de l'encaissement et génération des lots d'**e-reporting** (ventes B2C comptoir/boutique, B2B international, encaissements).

### Administrateur d'organisation (commerce, association, direction municipale)
- Accès dans le back-office dédié de l'organisation : `/fr/organizations/<slug>/admin/einvoicing`.
- Configuration indépendante par organisation :
  - Choix du connecteur : **Sandbox**, **Chorus Pro (B2G PISTE)**, **Peppol Access Point (AS4 / BIS 3.0)**, **Plateforme Agréée (PA / PDP générique)** avec presets **Pennylane, Tiime, Kolecto, Esker, Cegid**.
  - Choix de l'environnement (`sandbox` ou `production`).
  - Choix du format structuré (`Factur-X`, `UBL 2.1`, `CII D16B`) et du profil Factur-X (`minimum`, `basic`, `en16931`, `extended`).
  - Choix du mode d'émission : **Validation en lot (brouillons)** par défaut ou **Émission automatique à la validation**.
  - Choix de la fréquence d'e-reporting : **Décadaire** ou **Mensuelle**.
  - Identifiants API / OAuth2 / Webhook HMAC stockés chiffrés en **AES-256-GCM** au repos, propres à l'organisation.

### Comptable / Gestionnaire financier
- Validation et émission en lot des brouillons depuis le tableau de bord (`Valider et émettre le lot`).
- Relève des factures fournisseurs entrantes (`Relever les factures entrantes`) : chaque facture reçue est archivée avec empreinte SHA-256 et crée automatiquement un **brouillon de facture fournisseur** dans le module `purchasing`.
- Suivi du cycle de vie normalisé **AFNOR XP Z12-012** :
  - `200` Déposée (`DEPOSITED`)
  - `201` Émise (`ISSUED`)
  - `202` Prise en charge (`RECEIVED`)
  - `203` Mise à disposition (`DELIVERED`)
  - `204` En cours de traitement (`IN_PROGRESS`)
  - `205` Approuvée (`APPROVED`)
  - `206` Approuvée partiellement (`PARTIALLY_APPROVED`)
  - `207` En litige (`DISPUTED`)
  - `208` Suspendue (`SUSPENDED`)
  - `209` Complétée (`COMPLETED`)
  - `210` Refusée (`REFUSED`)
  - `211` Paiement transmis (`PAYMENT_SENT`)
  - `212` Encaissée (`PAID`) — déclenchée automatiquement lors de l'enregistrement du paiement dans `sales`
  - `213` Rejetée (`REJECTED`)
- Recherche dans l'**Annuaire PPF** (`/directory`) par SIREN (9 chiffres) ou SIRET (14 chiffres) avec détection automatique des entités publiques B2G (routage Chorus Pro) et mise en cache 24h.
- Téléchargement des archives probantes 10 ans (PDF/A-3 Factur-X ou XML UBL/CII) avec contrôle d'intégrité SHA-256 (`GET /api/einvoicing/archive/:id`).

### Client final
- Lecture du statut et des derniers événements AFNOR dans l'espace client (`/fr/account`), même lorsque le paiement en ligne est désactivé, et sur la page de paiement accessible par lien signé.
- Seuls les documents accessibles au client et les transmissions sortantes qui en proviennent sont affichés. Les brouillons, les transmissions en attente d'envoi, les erreurs internes et les motifs internes ne sont pas exposés. Les horaires sont affichés à l'heure de Paris.

### Super-Administrateur plateforme
- Vue de **Supervision globale** (`/fr/admin/einvoicing/supervision`) : suivi consolidé multi-organisations du volume de transmissions, des rejets/refus et de l'état de configuration de chaque organisation.
- Exports administratifs CSV/JSON via le registre d'exports core (`einvoicing.transmissions`, `einvoicing.ereporting`).

### Développeur & Architecture
- **Cœur générique** (`src/core/einvoice/`) :
  - `cii.ts` : sérialiseur CII UN/CEFACT D16B / Factur-X 1.09 (4 profils + 4 mentions obligatoires France 2026 : SIREN acheteur, adresse de livraison, nature de l'opération `BT-22`, option TVA sur les débits).
  - `ubl.ts` : sérialiseur UBL 2.1 EN 16931 (`Invoice` 380 & `CreditNote` 381, option Peppol BIS Billing 3.0).
  - `parse.ts` : parseur entrant CII + UBL Invoice & CreditNote.
  - `lifecycle.ts` : machine à états AFNOR XP Z12-012, génération XML e-reporting, empreintes SHA-256.
  - `providers/` : interface Effect `PAProvider` + 4 adaptateurs concrets (`sandbox.ts`, `chorus-pro.ts`, `peppol.ts`, `pdp-generic.ts`) + client Annuaire PPF (`ppf-directory.ts`) + fabrique `createPAProvider`.
- **Module métier** (`src/modules/einvoicing/`) créé via `pnpm module:new` :
  - 5 tables PostgreSQL avec **Row-Level Security (RLS)** activée et forcée (`einvoice_settings`, `einvoice_transmissions`, `einvoice_status_events`, `ereporting_batches`, `einvoice_directory_cache`).
  - Services 100 % **Effect** (`settings.service.ts`, `directory.service.ts`, `transmission.service.ts`, `ereporting.service.ts`, `cron.service.ts`).
  - Actions Astro typées (`actions.einvoicing.*`) + 2 endpoints API (`/api/einvoicing/webhook/[orgId]`, `/api/einvoicing/archive/[id]`).
  - Hooks non bloquants dans `salesDocument.service.ts` (émission et encaissement).
  - Traductions complètes 4 langues (`fr`, `en`, `es`, `ar`).

---

## 2. Sécurité, conformité et auditabilité

- **Chiffrement au repos** : tous les secrets de connexion PA (clé API, Client Secret OAuth2, secret webhook HMAC, mot de passe technique Chorus Pro) sont chiffrés avec `core/secrets` (AES-256-GCM) avant écriture en base et jamais exposés en clair dans l'interface ou les réponses API.
- **Webhooks signés** : `POST /api/einvoicing/webhook/[orgId]` vérifie la signature `X-PA-Signature` / `X-Webhook-Signature` en HMAC-SHA256 à temps constant (`timingSafeEqual`).
- **Isolation multi-tenant** : chaque requête est filtrée par `organizationId` (service) et protégée par PostgreSQL RLS (`04-rls.sql`).
- **Archivage probant 10 ans** : les factures émises, reçues et lots e-reporting sont scellés dans `PrivateStorage` avec empreinte SHA-256 vérifiée à chaque téléchargement.
- **RGPD / Privacy** : `privacy.ts` impose la conservation légale obligatoire de 10 ans (`erase: "retain"`, art. L123-22 Code de commerce) sur les pièces comptables et journaux de cycle de vie, tout en anonymisant les réglages de contact.
- **Journal d'audit** : chaque émission, validation en lot, transition de statut, webhook et soumission e-reporting est tracé dans `einvoice_status_events` et l'audit core.
