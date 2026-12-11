# Exploitation en production (H1–H19)

> Code : `src/core/ops/` (drapeaux, réglages, gardes, files, sauvegardes, délivrabilité),
> `src/core/scheduling/` (crons), `src/lib/observability/` (sondes, journaux, latences),
> `src/lib/store.ts` (stores partagés). Écrans : `/{lang}/admin/operations` (plateforme) et
> `/{lang}/organizations/{slug}/operations` (organisation). Incidents : [runbooks](./runbooks/README.md).

## 1. Démarrage

- **Contrôle des variables** (`src/lib/effect/boot.ts`, `pnpm env:check [--production]`) : en
  production, une erreur **arrête** le démarrage avec la liste des clés en cause (jamais leur valeur) :
  `BETTER_AUTH_SECRET` / `CRON_SECRET` absents ou de moins de 32 caractères, URL publiques non HTTPS,
  `DB_ENV` ≠ `PROD` ou `NODE_ENV` ≠ `production` (les deux doivent se recouper), `DATABASE_URL_PROD`
  absente ou sans `sslmode=require`. Avertissements non bloquants : `POLYWEB_SIGNING_SECRET` absent ou
  identique, `SENTRY_DSN`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `HEALTH_TOKEN`, `TRUST_PROXY`,
  `ALLOWED_HOSTS`, `BACKUP_OFFSITE_CMD`, clé de chiffrement des sauvegardes.
- **Migrations** : jamais automatiques au démarrage des réplicas. `pnpm db:migrate` est une étape de
  déploiement ; `/api/health/ready` reste en 503 tant qu'une migration est en attente.
- **Sondes** : `/api/health/live` (conteneur, sans E/S) et `/api/health/ready` (trafic) — voir
  [observabilité](./observability.md#sondes-h7).

## 2. Drapeaux (`core/ops/flags.ts`, écran « Interrupteurs »)

| Drapeau | Portées | Défaut | Effet |
|:--|:--|:--|:--|
| `maintenance` | plateforme, organisation | off | pages publiques → page 503 localisée + `Retry-After`, `/ready` en échec, crons en pause sauf exploitation ; les administrateurs gardent l'accès |
| `payments` | plateforme, organisation | on | autorise le démarrage de nouveaux paiements (webhooks et remboursements en cours continuent) |
| `public_signups` | plateforme | on | inscriptions publiques |
| `plugins` | plateforme, organisation | on | exécution des plugins |

Chaque drapeau vaut « hériter », « activé » ou « désactivé » par portée ; combinaison `any`
(maintenance : une portée suffit) ou `all` (les deux doivent l'autoriser). Lecture en cache, invalidée
entre instances par `cache_invalidations`.

## 3. Réglages (`core/ops/settings.ts`, table `ops_settings`)

Tout ce qui varie selon l'exploitant est réglable, avec défauts sûrs et bornes :

| Section | Portée | Défaut | Bornes |
|:--|:--|:--|:--|
| `security.requireTwoFactor` | chaque portée, **non héritée** | `off` (D4) | `off`, `admins`, `all` |
| `security.twoFactorGraceDays` | idem | 7 j | 0–90 |
| `security.sessionMaxDays` | plateforme (plafond), organisation (plus court seulement) | 7 j | 1–30 |
| `security.cspReporting` | héritée | `auto` (actif en production) | `auto`, `on`, `off` |
| `maintenance.message` (fr/en/es/ar), `retryAfterMinutes` | héritée | message par défaut, 30 min | 1–1440 min |
| `media.maxUploadMb` | héritée | 2 Mo | 1–20 |
| `deliverability` (domaine, sélecteurs DKIM, DMARC minimal, `List-Unsubscribe` signé) | héritée | DMARC `quarantine` | — |
| `retention.*` | héritée | voir [RGPD](./gdpr.md#4-rétention) | plancher légal |
| `rateLimits` | héritée | valeurs du code | — |
| `escalation` (nom, e-mail, téléphone) | héritée | vide | — |
| `health.smtpRequired`, `backup.*`, `dataExport.*`, `cache.*` | plateforme | SMTP non exigé ; sauvegarde 02:30 Europe/Paris, 14 archives, chiffrement `auto` ; export asynchrone > 5 000 lignes ; cache public `s-maxage=60`, `stale-while-revalidate=600` | — |

Permission : `ops:read` / `ops:update` (plateforme ou organisation). Chaque enregistrement est audité (`ops.settings.update`) ; les actions (relances, sauvegarde, révocation) sont auditées `ops.<action>`.

## 4. Sessions et 2FA (H4)

- **Inactivité** : 7 jours (durée par défaut de better-auth, renouvelée à l'usage). **Durée absolue** : plafond plateforme
  `security.sessionMaxDays`, raccourcissable par organisation sur son administration ; une session plus
  ancienne est révoquée par le middleware.
- **2FA exigée** (option par organisation et pour l'administration plateforme, **désactivée par
  défaut**) : pendant le délai de grâce, un bandeau invite à l'activer ; ensuite l'accès à
  l'administration concernée redirige vers le profil (`?twoFactor=required#security`).
- **Profil → Sessions actives** : appareil, IP partiellement masquée, dates ; révocation d'une
  session ou de toutes les autres (`POST /api/account/sessions`, audit `SESSION_REVOKED`).
- **Révocation globale** : écran d'exploitation plateforme (action `sessions.revokeAll`, confirmation,
  auditée), sauf la session de l'opérateur.
- Changement de mot de passe : case « déconnecter les autres sessions ».

## 5. Crons (`core/scheduling`, H10)

Registre unique `src/core/scheduling/jobs.ts` → `pnpm cron:generate` produit `vercel.json`,
`deploy/cron/crontab`, `deploy/cron/polyweb-cron` et les unités systemd, ainsi que
[docs/cron.md](./cron.md). Chaque route (`GET` pour Vercel, `POST`) exige `CRON_SECRET`, prend un verrou
consultatif Postgres par tâche (`pg_try_advisory_lock`, une seule exécution à la fois sur toutes les
instances), journalise `cron_runs` (début, fin, durée, issue, `requestId`) et passe son tour en
maintenance (sauf tâches d'exploitation). Dernières exécutions visibles sur l'écran d'exploitation.

## 6. Files et reprise

- **Outbox e-mail** : backoff, abandon après 6 essais, file morte relançable / abandonnable depuis
  l'écran d'exploitation (`email.retry`, `email.abandon`).
- **Outbox d'événements** (H12) : statut `pending` / `dispatched` / `dead`, backoff exponentiel
  plafonné, `EVENT_OUTBOX_MAX_ATTEMPTS` (défaut 8) puis file morte et alerte `EVENT_DEAD` aux
  administrateurs plateforme ; relance / abandon depuis l'écran (`event.retry`, `event.abandon`).
- **Webhooks** : file morte et relivraison dans l'administration des webhooks.

## 7. Délivrabilité e-mail (H11, D3)

`pnpm smtp:check [--email <adresse>] [--skip-dns]` et la section « Délivrabilité » de l'écran
d'exploitation vérifient SPF, DKIM (sélecteurs réglés), DMARC (politique minimale réglée) et que
`List-Unsubscribe` / `List-Unsubscribe-Post` sont couverts par la signature DKIM (`h=`).

## 8. Cache public et en-têtes

Seules les réponses HTML **anonymes 200** reçoivent `Cache-Control: public, max-age=0, s-maxage=…` et
`CDN-Cache-Control: max-age=…, stale-while-revalidate=…` (le service périmé est réservé au CDN : un navigateur ne ressert jamais une page anonyme périmée) ; toute réponse avec session, cookie posé ou erreur reste `private, no-store`.
En-têtes : CSP stricte avec rapports internes (`/api/csp-report`, agrégés, purgés), HSTS 2 ans,
`Permissions-Policy` complétée (`payment=()`, `usb=()`, `interest-cohort=()`). Voir [sécurité](./security.md).

## 9. Sauvegardes

Planifiées, chiffrées (`age` / `gpg`), copiées hors machine, avec exercice de restauration documenté :
voir [sauvegardes](./backup.md) et le [runbook restauration](./runbooks/restore.md).

## 10. Performance (H15)

Budgets Lighthouse (scores ≥ 90, poids JS / CSS / document / images / total, aucune ressource tierce)
et cibles de latence (TTFB p95 < 800 ms hors démarrage à froid) : voir [Lighthouse](./lighthouse.md#budgets-de-performance-h15).
