# Sauvegarde et restauration (brique m)

```bash
pnpm db:backup [--out backups] [--media] [--keep 7]
pnpm db:restore backups/polyweb-20261018-091525Z.tar.gz [--media] [--yes] [--verify-only]
```

Archive `polyweb-<horodatage>.tar.gz` :

- `manifest.json` — format, date, version (`POLYWEB_RELEASE`), migrations appliquées, sha256 et taille du dump, médias ;
- `db.dump` — `pg_dump --format=custom --no-owner --no-privileges` ;
- `media/…` — avec `--media`, tous les objets du Storage (local, S3 ou R2).

Restauration :

1. vérifie l'archive (chemins interdits `..`/absolus, manifest validé par Schema, sha256) ;
2. refuse une sauvegarde contenant des migrations inconnues du code (mettre le code à jour d'abord) ;
3. demande confirmation (`--yes` en local ; en production `CONFIRM_PROD=oui` reste obligatoire) ;
4. `DROP SCHEMA public CASCADE` puis `pg_restore --single-transaction --exit-on-error` ;
5. avec `--media`, réécrit les objets dans le Storage configuré ;
6. si le code est plus récent : `pnpm db:migrate`.

Variables : `BACKUP_DIR` (défaut `backups/`, ignoré par git), `BACKUP_KEEP`. Requiert `pg_dump`,
`pg_restore`, `psql` et `tar` (même version majeure de Postgres que le serveur, ou plus récente).
Les identifiants passent par `PGPASSWORD` & co, jamais en argument.

## Planification, chiffrement et copie hors machine (H9)

- **Cron** `/api/cron/backup` (registre `core/scheduling`, verrou Postgres, journal `cron_runs`) :
  tick toutes les 15 min, exécution réelle une fois par jour à l'heure réglée dans
  **Exploitation → Sauvegardes** (défaut **02:30 Europe/Paris**, `backup.time` / `backup.timeZone`),
  conservation `backup.keep` (défaut 14 archives, `BACKUP_KEEP` en ligne de commande). Bouton
  « Lancer une sauvegarde » sur l'écran d'exploitation plateforme (action `backup.run`, auditée).
- **Chiffrement** par binaire système, aucune dépendance npm (`backup.encryption` : `auto`, `age`,
  `gpg`, `off`) :
  - `BACKUP_AGE_RECIPIENT` — une ou plusieurs clés publiques `age1…` (virgules) → `*.tar.gz.age` ;
  - `BACKUP_GPG_RECIPIENT` — identifiant / empreinte de clé publique importée → `*.tar.gz.gpg` ;
  - en production, une sauvegarde **non chiffrée est refusée** sauf `BACKUP_ALLOW_PLAINTEXT=oui` ;
  - l'archive en clair est supprimée après chiffrement.
- **Copie hors machine** : `BACKUP_OFFSITE_CMD`, exécutée par `sh -c` avec le chemin de l'archive dans
  la variable `BACKUP_FILE` (jamais interpolé), par exemple
  `restic -r s3:… backup "$BACKUP_FILE"` ou `rclone copy "$BACKUP_FILE" remote:polyweb/`. Les
  identifiants du dépôt sont des secrets d'environnement (`RESTIC_PASSWORD`, `RCLONE_CONFIG_*`…).
  **Jamais** vers le bucket public des médias.
- **Restauration d'une archive chiffrée** : `pnpm db:restore backups/polyweb-….tar.gz.age` déchiffre
  d'abord (`BACKUP_AGE_IDENTITY` = fichier de clé privée age, ou trousseau gpg), le clair temporaire
  est supprimé en fin de programme.
- Chaque sauvegarde réussie est auditée (`ops.backup.create` : taille, chiffrement, copie hors machine, migrations, médias) ; un échec alerte les
  administrateurs plateforme (notification `BACKUP_FAILED`) et apparaît sur l'écran d'exploitation.

## Exercice de restauration (trimestriel)

Procédure pas à pas : [runbook restauration](./runbooks/restore.md). Résumé :

1. Récupérer la dernière archive hors machine (`restic restore latest …` / `rclone copy …`).
2. Sur une base **jetable** (`RESTORE_TEST_DATABASE_URL` ou instance de préproduction) :
   `pnpm db:restore <archive> --verify-only` (intégrité, manifeste, migrations), puis restauration
   complète `DATABASE_URL=<base jetable> pnpm db:restore <archive> --yes`.
3. Démarrer l'application sur cette base, vérifier `/api/health/ready` (200), une connexion admin,
   une page publique, le dernier article et la dernière facture.
4. Noter date, archive, durée (RTO) et âge de l'archive (RPO) dans le journal d'exercice
   (`docs/runbooks/restore.md`, tableau « Exercices »), puis supprimer la base jetable.

Tests : `tests/integration/backup/backup.test.ts` (restauration réelle si `RESTORE_TEST_DATABASE_URL`).
