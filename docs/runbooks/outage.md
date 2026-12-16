# Indisponibilité

## Symptômes
- Pages en 5xx, délais, `/api/health/ready` en 503, alertes de supervision, pic d'erreurs Sentry.
- Latences p95 au-dessus des cibles ([Lighthouse](../lighthouse.md#budgets-de-performance-h15)).

## Vérifications
1. `/api/health/live` : 200 ? Sinon le processus est tombé → journaux du conteneur / service (`docker logs`, `journalctl -u polyweb`).
2. `/api/health/ready` : lire le champ en échec.
   - `db.ok=false` → Postgres (disque, connexions max, TLS, réseau). `SELECT 1` depuis l'hôte applicatif.
   - `migrations` en attente → un déploiement n'a pas lancé `pnpm db:migrate`.
   - `extensions` manquantes → `unaccent` / `pg_trgm` (`pnpm db:infra`).
   - `uploads=false` → stockage local non inscriptible (disque plein, droits).
   - `maintenance=true` → drapeau actif (voulu ?), voir [maintenance](./maintenance.md).
   - SMTP exigé et absent → [bascule SMTP](./smtp-switch.md).
3. Journaux : erreurs récurrentes par route (`requestId`), dernier déploiement (`version` dans `/ready`).
4. Crons : écran d'exploitation → dernières exécutions (`failed`, durées anormales, `skipped: locked` répétés).

## Actions
- Retour arrière : redéployer la version précédente (`POLYWEB_RELEASE`), sans revenir sur une migration déjà appliquée (les migrations sont additives ; voir `src/database/migrations/down/` seulement sur décision explicite).
- Surcharge : augmenter les réplicas ; resserrer temporairement les limites de débit (Exploitation → Limites de débit) ; activer la [maintenance](./maintenance.md) si les données risquent d'être corrompues.
- Base saturée : identifier les requêtes longues (`pg_stat_activity`), les annuler (`pg_cancel_backend`) ; le délai de requête applicatif (`statement_timeout` par transaction) limite déjà les dérives.

## Après-coup
- Entrée au journal des incidents (README), cause racine, action préventive (test, alerte, budget).
- Vérifier les files (e-mail, événements, webhooks) : relancer les éléments partis en file morte pendant l'incident ([files mortes](./dead-queues.md)).
