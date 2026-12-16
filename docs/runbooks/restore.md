# Restauration et exercice trimestriel

Référence : [sauvegardes](../backup.md).

## Restauration en incident
1. Activer la [maintenance](./maintenance.md) (plus aucune écriture publique).
2. Choisir l'archive : la plus récente **avant** l'incident (horodatage UTC dans le nom).
   Récupérer depuis le dépôt hors machine si besoin : `restic restore latest --target ./restore` ou
   `rclone copy remote:polyweb/<archive> backups/`.
3. Prendre une sauvegarde de l'état actuel (même corrompu) : `pnpm db:backup --out backups/pre-restore`.
4. Vérifier l'archive : `pnpm db:restore backups/<archive> --verify-only` (chemins, manifeste, sha256,
   migrations connues du code). Archive chiffrée : `BACKUP_AGE_IDENTITY=<clé privée>` ou trousseau gpg.
5. Restaurer : `CONFIRM_PROD=oui pnpm db:restore backups/<archive> [--media]` (production) ; puis
   `pnpm db:migrate` si le code est plus récent.
6. `/api/health/ready` → 200 ; connexion admin ; une page publique ; dernier contenu / dernière facture attendus.
7. Désactiver la maintenance. Relancer les files si nécessaire ([files mortes](./dead-queues.md)).

Ne jamais restaurer **depuis** ou **vers** le bucket public des médias.

## Exercice trimestriel (obligatoire, pas seulement recommandé)
1. Sur une base jetable (`RESTORE_TEST_DATABASE_URL` ou préproduction) : récupérer la dernière archive hors machine.
2. `pnpm db:restore <archive> --verify-only`, puis `DATABASE_URL=<base jetable> pnpm db:restore <archive> --yes`.
3. Démarrer l'application sur cette base ; `/ready` 200 ; connexion admin ; page publique ; compter
   utilisateurs, articles, factures et comparer à la production (ordre de grandeur).
4. Mesurer : **RPO** (âge de l'archive au moment du test) et **RTO** (durée totale de la procédure).
5. Détruire la base jetable et le clair temporaire ; consigner ci-dessous.

| Date | Archive | Chiffrement | RPO | RTO | Opérateur | Remarques |
|:--|:--|:--|:--|:--|:--|:--|
| — | — | — | — | — | — | — |

Test automatisé complémentaire : `tests/integration/backup/backup.test.ts` (restauration réelle avec
`RESTORE_TEST_DATABASE_URL`, exécuté par `pnpm qa`).
