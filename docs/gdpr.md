# RGPD — export, effacement, rétention, consentement (H18)

> Code : `src/core/privacy/` (registre, export, effacement, consentement), déclarations
> `src/modules/*/privacy.ts` et `src/core/privacy/declarations/*`, agrégées dans
> `src/modules/privacy.ts`. Tests : `tests/unit/hardening/privacy-contract.test.ts`,
> `tests/integration/hardening/hardening-db.test.ts`.

## 1. Registre des données personnelles

Chaque module déclare, **table par table**, ce que contient l'export d'un utilisateur et ce que devient
la ligne à la suppression du compte (décision D2 : on anonymise le contenu public, on efface le privé) :

| Mode | Usage | À la suppression du compte |
|:--|:--|:--|
| `delete` | donnée privée (sessions, favoris, réactions, préférences, notifications, abonnements e-mail par adresse…) | supprimée explicitement, puis cascade de la clé étrangère |
| `anonymize` | contenu public ou attribution (articles, avis, commentaires, fiches, « créé par ») | lien utilisateur mis à `NULL`, colonnes `scrub` vidées ; affiché « Compte supprimé » |
| `retain` | pièce soumise à obligation légale (factures, commandes, paiements, remboursements, journal d'audit) | conservée, détachée du compte ; `reason` obligatoire |

Projection d'export par colonne : `full` (la ligne, colonnes sensibles retirées) ou `reference`
(table, identifiant, date) pour une simple attribution sur une donnée d'organisation, afin de ne pas
exporter les données de tiers.

**Test de contrat** : échoue si une table liée à `user.id` (clé étrangère) n'est déclarée nulle part,
ou si le mode d'effacement contredit la clé (ex. `anonymize` sur une colonne `NOT NULL` ou en
`ON DELETE CASCADE`). La migration 0060 a converti `blog_posts.author_id`, `services.provider_id` et les
autres attributions publiques de `CASCADE` en `SET NULL`.

**Nouveau module** : `pnpm module:new` génère `src/modules/<module>/privacy.ts` (à compléter) et
l'inscrit entre les marqueurs de `src/modules/privacy.ts`.

## 2. Export (`/api/export-data`, droit d'accès et portabilité)

- Bouton « Exporter mes données » du profil (zone sensible). JSON par module et par table.
- Au-delà de `dataExport.asyncThresholdRows` lignes (défaut 5 000, réglable par instance), la
  demande passe en file (`personal_data_requests`) : le cron `privacy` produit un **fichier privé**
  (stockage `private/`), notifie l'utilisateur (`PERSONAL_DATA_READY`) avec un **lien signé**
  `/api/privacy/exports/<id>` valable `retention.personalDataExportHours` (défaut 72 h) ; le ménage
  horaire supprime les fichiers expirés. Une seule demande en cours par utilisateur.
- Chaque export est audité `USER_DATA_EXPORT` (mode `sync` / `async`, nombre de lignes).

## 3. Effacement (suppression du compte, droit à l'effacement)

Hook de base de données `user.delete.before` de better-auth (`src/lib/auth.ts`) : `erasePersonalData`
applique le registre dans **une transaction** (`withDbActorContext`, délai de requête 5 min), puis le
compte est supprimé ; l'avatar est retiré du stockage. Le rapport `deleted` / `anonymized` /
`retained` est audité (`USER_DATA_ERASE`). Toute suppression passe par ce hook : par l'utilisateur
(lien de confirmation par e-mail) comme par un administrateur (« Supprimer l'utilisateur »).

## 4. Rétention

Réglable par instance et par organisation (écrans **Exploitation → Rétention des données**), avec plancher légal :

| Donnée | Réglage | Défaut |
|:--|:--|:--|
| Journal d'audit | `AUDIT_RETENTION_DAYS` + réglage organisation | 365 j |
| Outbox e-mail (envoyés / abandonnés) | `retention.emailOutboxDays` | 90 j |
| Livraisons de webhooks | `retention.webhookDeliveriesDays` | 90 j |
| Journal des crons (`cron_runs`) | `retention.cronRunsDays` | 30 j |
| Rapports CSP | `retention.cspReportsDays` | 30 j |
| Preuves de consentement | `retention.consentProofDays` | 1 825 j (5 ans) |
| Exports RGPD (fichiers) | `retention.personalDataExportHours` | 72 h |
| Soumissions de formulaires | `retention.formSubmissionsDays` (0 = illimité ; durée propre à chaque formulaire possible) | 0 |
| Journaux de recherche | module recherche | 90 j |
| Fichiers de relevés bancaires | module banque | réglage banque |

La purge est faite par le cron `housekeeping` (et `audit-retention` pour l'audit).

## 5. Consentement aux cookies

`CookieConsent.astro` garde le choix dans le navigateur **et** l'envoie à `POST /api/consent` :
sujet haché (HMAC du secret de signature sur l'identifiant du compte, sinon un identifiant pseudonyme
du navigateur), date, version de la politique (`COOKIE_POLICY_VERSION`), catégories, action (accord /
retrait). Aucun identifiant publicitaire. Table `cookie_consents`, jointe à l'export, purgée après la
durée de preuve. Le retrait se fait depuis le même bandeau de consentement (action `withdraw` enregistrée).

## 6. Journal des traitements (art. 30) et bases légales

| Traitement | Données | Base légale | Durée |
|:--|:--|:--|:--|
| Compte et authentification | identité, e-mail, sessions (IP, navigateur), 2FA, passkeys | contrat | durée du compte ; sessions ≤ plafond réglé |
| Sécurité et audit | journal d'audit (IP, navigateur, action) | intérêt légitime | rétention audit |
| Limites de débit | clé technique (IP / compte) par fenêtre | intérêt légitime | fenêtre (minutes) |
| Contenus publiés (blog, avis, forums, annonces) | contenu, attribution | contrat / consentement à la publication | jusqu'à suppression ; anonymisé à l'effacement du compte |
| Commandes, factures, paiements, remboursements | identité, adresses, montants | obligation légale (comptable) | 10 ans |
| Réservations, formations, événements | identité, créneaux, participation | contrat | durée de la relation + prescription |
| CRM, contact, formulaires | coordonnées, messages | intérêt légitime / consentement | rétention par formulaire |
| E-mails transactionnels et notifications | e-mail, contenu, statut d'envoi | contrat | rétention outbox |
| Lettres d'information | e-mail, langue, jetons | consentement (double opt-in) | jusqu'au désabonnement |
| Consentement cookies | sujet haché, choix, version | obligation légale (preuve) | 5 ans |
| Sauvegardes | copie chiffrée de la base | intérêt légitime (continuité) | `backup.keep` archives |

Responsable de traitement et contact : à renseigner par l'exploitant dans les mentions légales
(module CMS « Mentions légales ») et dans **Exploitation → Contact d'astreinte**.
