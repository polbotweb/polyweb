# Fuite de secret

## Symptômes
- Secret visible dans un dépôt, un journal, une capture, un ticket ; alerte de secret scanning ; poste ou sauvegarde perdus.

## Vérifications
1. Identifier **quel** secret et depuis quand il est exposé (historique git, date du journal).
2. Audit : actions inhabituelles depuis cette date (`/fr/admin/audit`), connexions et IP.

## Actions (par secret)
| Secret | Rotation | Effets |
|:--|:--|:--|
| `BETTER_AUTH_SECRET` | nouveau secret (`openssl rand -base64 48`), redéploiement | toutes les sessions invalidées ; suivre [révocation massive](./mass-session-revocation.md) |
| `POLYWEB_SIGNING_SECRET` | nouveau secret | liens signés (désinscription, exports RGPD, téléchargements) invalidés ; secrets d'organisation scellés : **rechiffrer** avant de retirer l'ancien |
| `CRON_SECRET` | nouveau secret, mettre à jour le planificateur (Vercel, crontab, systemd) | crons refusés jusqu'à mise à jour |
| `HEALTH_TOKEN` | nouveau jeton, mettre à jour la supervision | — |
| `DATABASE_URL_PROD` (mot de passe) | `ALTER ROLE … PASSWORD`, redéploiement | coupure brève |
| SMTP / Stripe / GoCardless / stockage S3 | révoquer la clé chez le fournisseur, en créer une, redéployer | vérifier les webhooks fournisseurs (secret de signature) |
| Clé de déchiffrement des sauvegardes (`BACKUP_AGE_IDENTITY`) | nouvelle paire, `BACKUP_AGE_RECIPIENT` mis à jour, nouvelle sauvegarde complète | les anciennes archives restent lisibles avec l'ancienne clé : les détruire hors machine si la clé a fuité |
| Jetons API v1 | révoquer dans Administration → Plateforme → Jetons API | — |

- Retirer le secret de l'historique git n'est **pas** une rotation : toujours faire tourner.
- `pnpm env:check --production` après rotation.

## Après-coup
- Audit des actions faites avec le secret pendant la fenêtre d'exposition.
- Notification CNIL sous 72 h si des données personnelles ont pu être consultées (voir [RGPD](../gdpr.md)).
- Journal des incidents.
