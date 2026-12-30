# Recherche

Deux surfaces **strictement séparées** (aucune route, table ni composant partagé) :

| Surface | Table | Qui | Où |
|---|---|---|---|
| **Admin** (globale) | `search_entries` (projection, décision D3) | membres selon permissions | palette **Ctrl/Cmd-K**, `/{lang}/admin/search`, `/{lang}/organizations/<slug>/search` |
| **Publique** | `search_documents` (contenu publié) | tout le monde | `/{lang}/search`, `GET /api/v1/search`, ancien `GET /api/search` |

Moteur : **PostgreSQL seul** — `tsvector` pondéré par langue, `unaccent` (accents) et `pg_trgm`
(fautes de frappe, sous-chaînes), extensions activées par la migration 0059 (décision D2) et
vérifiées par `/api/health` (`search.extensions`). Fonctions immuables `immutable_unaccent`,
`search_norm` (minuscules, sans accents, arabe normalisé : tachkil, tatwil, alef, ya, ta marbuta),
`search_regconfig`, `search_tsv`.

## Recherche admin

- Palette dans les barres latérales admin et organisation : dialogue natif, clavier complet
  (↑ ↓ Entrée Échap, `/` ou Ctrl/Cmd-K), lecteur d'écran (combobox + listbox), RTL ; actions de
  navigation ; aucune analytique.
- Page complète : facettes entité / statut, pagination, surlignage sûr (texte échappé + `<mark>`).
- Classement : correspondance exacte d'identifiant (n° de document, e-mail, SIREN…) en tête,
  `ts_rank_cd`, similarité trigramme (seuil réglable), préfixe du dernier mot, récence, boosts par
  entité, résultats épinglés / masqués par requête, synonymes par org.
- Permissions et tenant : organisation tirée de la session, filtrage SQL par entités lisibles,
  données personnelles masquées sans `exports:pii`. **Jamais indexés** : messagerie privée,
  sessions, comptes, jetons, secrets (`FORBIDDEN_TABLES`).
- Entités : ventes, CRM, achats, logistique, réservations, banque, boutique (commandes, retours),
  abonnements, fiscalité, blog, services, annonces, et le cœur (contenus, formulaires, sites, comptes).
  Produits, événements, cours, formations et forums n'ont pas de fiche admin dédiée : non indexés.
- Indexation : rattrapage par point de contrôle `(updated_at, id)` chaque minute
  (`POST /api/cron/search`), temps réel sur les événements déclarés, balayage horaire des entrées
  orphelines, réindexation complète à la demande (`search:reindex`).

## Recherche publique

`/{lang}/search` : contenu publié uniquement, synonymes et épinglages publics, tolérance aux fautes,
facettes par type, autocomplétion, `noindex`, limiteur par IP, requête min. 2 caractères. L'ancien
`/api/search` garde son URL et passe sur le nouveau moteur (sans organisation).

Pilotes `SEARCH_DRIVER` (public seulement) : `postgres` (défaut), `meilisearch`, `pagefind`.
Réindexation publique : `pnpm search:reindex [--site slug]`. `pnpm search:reindex --include-admin` reconstruit également la recherche du back-office. Après validation de sa transaction, `pnpm db:seed` exécute cette commande pour remplir les deux index. Les articles, services et pages historiques sont rattachés au site par défaut.

## Réglages par organisation (`search:settings`)

Entités désactivées, boosts, lemmatisation par langue, longueur d'extrait, longueur min., seuil
de fautes, taille de page, demi-vie de récence, analytique (activée, rétention 90 j, respect de
DNT / GPC), actions de la palette ; synonymes (équivalence, sens unique) et épinglages.

## Analytique (`search:analytics`)

`search_queries` : requête normalisée, surface, nombre de résultats, clic — **sans IP ni identifiant
d'utilisateur**, rétention réglable, DNT respecté ; tableaux « sans résultat », « les plus
cherchées », taux de clic.

## Listes admin

Les loaders de listes passent par `textMatch` (`core/search/match`) : insensible à la casse, aux
accents et tolérant aux fautes, plus aucun `ILIKE` maison.

## Développeur

Déclarer `src/modules/<m>/searchables.ts` (gabarit `pnpm module:new`, inscrit dans
`src/modules/search.ts`) avec `defineSearchable({ entity, label, table, permission, title,
subtitle, keys, status, path, events })`. Tests : `tests/unit/search/*`,
`tests/integration/exports-search*.test.ts`, `tests/integration/search/search.test.ts`.
