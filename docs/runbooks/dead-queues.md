# Files mortes : e-mails, événements, webhooks

## Symptômes
- Utilisateurs sans e-mail (vérification, réinitialisation, notifications) ; alerte in-app `EVENT_DEAD` ;
  intégrations qui ne reçoivent plus de webhooks ; compteurs « file morte » non nuls sur l'écran d'exploitation.

## Vérifications
1. Écran d'exploitation → sections **E-mails en échec** et **Événements en file morte** : e-mails (en attente / morts), événements (backlog / morts), dernière erreur.
2. Crons `notifications` et `webhooks` : dernières exécutions (`cron_runs`), `failed` ou absentes (planificateur arrêté, `CRON_SECRET` désynchronisé).
3. E-mail : `pnpm smtp:check` (connexion, authentification, SPF / DKIM / DMARC).
4. Webhooks : Administration → Webhooks → livraisons (statut HTTP du récepteur).

## Actions
- Cause corrigée (SMTP, récepteur, secret de cron) puis **relancer** depuis l'écran d'exploitation :
  `Relancer` (e-mail : remis en file, compteur à zéro) ou `Abandonner` (message obsolète, ex. code OTP expiré).
- Événements : relance individuelle (`event.retry`) ; le plafond se règle par `EVENT_OUTBOX_MAX_ATTEMPTS`.
- Webhooks : relivraison depuis la fiche du webhook ; désactiver un récepteur durablement en échec.
- Planificateur arrêté : `pnpm cron:generate` puis réinstaller (crontab / systemd) ou vérifier `vercel.json`.

## Après-coup
- Les relances / abandons sont audités. Prévenir les utilisateurs concernés si des e-mails critiques ont été perdus.
