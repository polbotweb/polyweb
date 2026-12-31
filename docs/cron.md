# Tâches planifiées (crons)

> Généré par `pnpm cron:generate` depuis src/core/scheduling/jobs.ts — ne pas éditer à la main.

Chaque tâche est une route `POST` (et `GET`, pour Vercel Cron) sous `/api/cron/*`, authentifiée par
`Authorization: Bearer $CRON_SECRET`. Le socle (`cronRoute`, `src/core/scheduling/server/run.ts`) :

- prend un **verrou consultatif Postgres** par tâche (`pg_try_advisory_lock(7261, clé)`) : deux ticks qui se
  chevauchent ou deux réplicas ne lancent jamais le même travail ; le second répond `200 {"skipped":"locked"}` ;
- journalise chaque exécution dans `cron_runs` (début, fin, durée, issue, `requestId`, résumé) ; visible dans
  **Administration → Exploitation** ; purge par le ménage (`retention.cronRunsDays`) ;
- met en **pause** les tâches métier pendant la maintenance ; les tâches d'exploitation continuent.

Les fréquences sont en **UTC**. Les tâches « à l'heure de chaque organisation » (banque, réassort, sauvegarde)
tournent souvent et décident elles-mêmes selon le fuseau réglé.

| Tâche | Route | Cron (UTC) | Fréquence | Module | Maintenance | Durée max | Rôle |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `audit-retention` | `/api/cron/audit-retention` | `40 2 * * *` | chaque jour à 02:40 UTC | audit | continue | 300 s | Purge du journal d’audit au-delà de la rétention. |
| `backup` | `/api/cron/backup` | `*/15 * * * *` | toutes les 15 minutes | core | continue | 3600 s | Sauvegarde chiffrée quotidienne à l’heure locale réglée (défaut 02:30 Europe/Paris), copie externe, rotation. |
| `banking` | `/api/cron/banking` | `5 * * * *` | chaque heure à :05 | banking | en pause | 300 s | Banque : chaque organisation à son heure (flux, rapprochement, résumé quotidien). |
| `classifieds` | `/api/cron/classifieds` | `25 * * * *` | chaque heure à :25 | classifieds | en pause | 300 s | Expiration des petites annonces et relances avant échéance. |
| `einvoicing` | `/api/cron/einvoicing` | `20 * * * *` | chaque heure à :20 | einvoicing | en pause | 300 s | Facturation électronique : statuts AFNOR des transmissions ouvertes et relève des factures entrantes, par organisation activée. |
| `exports` | `/api/cron/exports` | `* * * * *` | chaque minute | exports | en pause | 300 s | Traite les exports et imports asynchrones, planifications d’exports. |
| `fx-rates` | `/api/cron/fx-rates` | `30 15 * * 1-5` | chaque jour à 15:30 UTC, du lundi au vendredi | multi-currency | en pause | 300 s | Import des taux de change BCE (jours ouvrés). |
| `housekeeping` | `/api/cron/housekeeping` | `17 * * * *` | chaque heure à :17 | core | continue | 300 s | Ménage : limites de débit expirées, journal d’invalidation, rétention (e-mails, webhooks, formulaires, crons, CSP, consentements). |
| `notifications` | `/api/cron/notifications` | `* * * * *` | chaque minute | notifications | en pause | 300 s | Envoie l’outbox e-mail (verrou de ligne, backoff, file morte). |
| `payments-expire` | `/api/cron/payments-expire` | `*/10 * * * *` | toutes les 10 minutes | payments | en pause | 300 s | Expire les paiements abandonnés et rejoue les remboursements incertains. |
| `privacy` | `/api/cron/privacy` | `* * * * *` | chaque minute | core | continue | 300 s | Prépare les exports RGPD volumineux (fichier privé, lien signé). |
| `publish` | `/api/cron/publish` | `*/5 * * * *` | toutes les 5 minutes | cms | en pause | 300 s | Publication / dépublication programmées, purge de la corbeille, exports FEC mensuels. |
| `purchasing` | `/api/cron/purchasing` | `10 * * * *` | chaque heure à :10 | purchasing | en pause | 300 s | Réapprovisionnement automatique à l’heure réglée par tenant. |
| `reminders` | `/api/cron/reminders` | `0 7 * * *` | chaque jour à 07:00 UTC | notifications | en pause | 300 s | Relances quotidiennes (factures échues…), idempotentes. |
| `search` | `/api/cron/search` | `*/5 * * * *` | toutes les 5 minutes | search | en pause | 300 s | Indexation incrémentale de la recherche (balayage des entrées modifiées). |
| `search-reindex` | `/api/cron/search-reindex` | `0 3 * * 0` | chaque jour à 03:00 UTC, le dimanche | search | en pause | 1800 s | Réindexation complète hebdomadaire. |
| `webhooks` | `/api/cron/webhooks` | `* * * * *` | chaque minute | webhooks | en pause | 300 s | Relance les livraisons de webhooks dues et reprend l’outbox d’événements. |

## Déclencheurs

- **Vercel** : `vercel.json` (racine) contient la section `crons` ; définir `CRON_SECRET` dans le projet
  (Vercel l'envoie en `Authorization: Bearer`). Les fréquences infra-horaires exigent un plan Pro.
- **VPS / Docker** : `deploy/cron/crontab` (cron système) ou `deploy/cron/systemd/` (minuteries) ; renseigner
  `POLYWEB_URL` et `CRON_SECRET` dans `/etc/polyweb/cron.env` (droits 600).
- Lancement manuel : `curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" "$POLYWEB_URL/api/cron/<tâche>"`.

## Ajouter une tâche

1. Créer `src/pages/api/cron/<clé>.ts` avec `export const POST = cronRoute("<clé>", () => …)` et
   `export const GET = POST`.
2. La déclarer dans `src/core/scheduling/jobs.ts` (fréquence, module, description fr/en, `ops` si elle doit
   tourner pendant la maintenance).
3. `pnpm cron:generate` (ce fichier, `vercel.json`, crontab, systemd). Le test
   `tests/unit/hardening/scheduling.test.ts` échoue si une route n'est pas déclarée ou si les fichiers générés
   ne sont pas à jour.
