# Runbooks d'incident (H19)

Fiches courtes pour agir en situation réelle. Chacune suit le même plan : **symptômes**, **vérifications**,
**actions**, **après-coup** (audit, communication, exercice).

| Fiche | Quand |
|:--|:--|
| [Indisponibilité](./outage.md) | site ou API en erreur / lent, `/ready` en 503 |
| [Fuite de secret](./secret-leak.md) | secret exposé (dépôt, log, capture, poste perdu) |
| [Session admin compromise](./admin-session-compromise.md) | action admin inexpliquée, connexion suspecte |
| [Bascule maintenance](./maintenance.md) | intervention planifiée ou incident nécessitant de couper le public |
| [Restauration](./restore.md) | perte / corruption de données, exercice trimestriel |
| [Files mortes e-mail / webhooks / événements](./dead-queues.md) | messages non partis, alertes `EVENT_DEAD` |
| [Certificat TLS](./tls-certificate.md) | certificat expiré ou bientôt, erreurs HTTPS |
| [Bascule SMTP](./smtp-switch.md) | fournisseur e-mail en panne ou bloqué |
| [Révocation massive des sessions](./mass-session-revocation.md) | compromission large, fuite de `BETTER_AUTH_SECRET` |
| [Escalade](./escalation.md) | qui prévenir, dans quel ordre |

## Outils communs

- **Sondes** : `curl -s -H "Authorization: Bearer $HEALTH_TOKEN" https://<site>/api/health/ready | jq` (statut,
  base, migrations, extensions, stockage, maintenance, SMTP, cache, latences p50 / p95) ;
  `curl -s https://<site>/api/health/live`.
- **Journaux** : JSON une ligne par requête (`requestId`, route, statut, durée) ; filtrer par
  `requestId` (renvoyé au client dans `X-Request-Id`, visible dans les erreurs signalées).
- **Erreurs** : reporter Sentry-compatible (`SENTRY_DSN`) ; traces OTLP si configurées.
- **Écran d'exploitation** : `/fr/admin/operations` (état, drapeaux, maintenance, 2FA, sessions,
  délivrabilité, rétention, sauvegardes, files, crons, rapports CSP).
- **Audit** : `/fr/admin/audit` (filtrer par action, utilisateur, période) ; append-only.
- **Commandes** : `pnpm env:check --production`, `pnpm smtp:check`, `pnpm db:backup`, `pnpm db:restore`,
  `pnpm cron:generate`.

## Règles

- Ne jamais coller un secret, un cookie ou une donnée personnelle dans un ticket ou un canal de discussion.
- Toute action d'exploitation passe, si possible, par l'écran d'exploitation (auditée) plutôt que par SQL.
- Après tout incident : entrée dans le journal ci-dessous (date, durée, cause, actions, suivi).

## Journal des incidents

| Date | Fiche | Durée | Cause | Suivi |
|:--|:--|:--|:--|:--|
| — | — | — | — | — |
