# Observabilité (brique l)

## Traces / métriques / logs — OpenTelemetry

Exporteur OTLP/HTTP JSON **natif d'Effect** (`effect/observability`), sans SDK OpenTelemetry.
Activé dès que `OTEL_EXPORTER_OTLP_ENDPOINT` est défini (ex. `http://localhost:4318`,
collecteur OTel, Jaeger, Grafana Tempo, Honeycomb…).

| Variable | Rôle |
|---|---|
| `OTEL_EXPORTER_OTLP_ENDPOINT` | URL de base OTLP/HTTP (désactivé si vide) |
| `OTEL_EXPORTER_OTLP_HEADERS` | `clé=valeur,clé2=valeur2` (authentification) |
| `OTEL_SERVICE_NAME` | défaut `polyweb` |
| `OTEL_SDK_DISABLED=true` | coupe l'export |
| `POLYWEB_RELEASE` | version (sinon `npm_package_version`) |

Spans produits : une span serveur par requête (`GET /[lang]/f/[slug]`, motif de route — pas
d'URL brute), `http …` pour chaque `apiRoute`, et tous les `Effect.withSpan` du code (`db.*`,
`webhook.*`, `search.*`, `forms.submit`, `plugin.*`, `mail.send`…). Les logs Effect
(`Effect.log*`) partent aussi en OTLP.

## Erreurs — Sentry (ou compatible)

`SENTRY_DSN` active le service `ErrorReporter` (envoi d'« envelopes » par fetch, compatible
Sentry / GlitchTip / Bugsink, sans SDK). `SENTRY_ENVIRONMENT`, `SENTRY_SAMPLE_RATE` (0..1).

Remontés : défauts (exceptions inattendues) et erreurs typées 5xx des `apiRoute`, défauts des
pages (`runAppResult`), exceptions de rendu (middleware). Jamais envoyés : en-têtes, cookies,
corps, query string. L'envoi a un délai de 3 s et n'échoue jamais pour l'appelant.

Dans du code Effect : `yield* captureError(err, { tags: { … } })`.

## Corrélation des requêtes et journaux (H6)

- **`X-Request-Id`** : en-tête entrant accepté s'il est valide (`[A-Za-z0-9._:-]{8,64}`), sinon UUID
  généré ; renvoyé au client, posé sur `Astro.locals.requestId`, annoté sur la span
  (`polyweb.request_id`), les logs Effect, le reporter d'erreurs et le journal des crons (`cron_runs`).
- **`traceparent`** W3C entrant validé, annoté sur la span (`w3c.traceparent`) ; les webhooks sortants
  portent un `traceparent` issu de la span courante (requête ou cron) pour corréler côté récepteur.
- **Journaux JSON** en production (`LOG_FORMAT=json|text`, défaut `json` si production) : une ligne
  par requête — niveau, message, `requestId`, motif de route, statut, durée. Jamais de query string,
  cookie, corps, e-mail ni jeton. Les échecs d'envoi d'e-mail d'authentification ne journalisent qu'un
  code et l'identifiant utilisateur.
- Au démarrage en production, un avertissement signale l'absence d'OTLP ou de reporter d'erreurs
  (`pnpm env:check --production` liste aussi ces avertissements).

## Sondes (H7)

| Route | Rôle | Statut |
|:--|:--|:--|
| `GET /api/health/live` | liveness (processus vivant, sans dépendance) | toujours 200 |
| `GET /api/health/ready` | readiness : base, migrations appliquées, extensions, stockage inscriptible, maintenance, SMTP si exigé (`health.smtpRequired`) | 200 (`ok` / `degraded` si SMTP absent non exigé) ou 503 |
| `GET /api/health` | compatibilité (équivaut à `ready`) | idem |

`ready` est protégée par `HEALTH_TOKEN` (`Authorization: Bearer …`) ; elle renvoie version
(`POLYWEB_RELEASE`), uptime, état du cache et **latences p50 / p95** par groupe (`public`, `api`,
`admin`, `ready`) sur les 500 dernières requêtes de l'instance (mémoire, sans service tiers). Le
`HEALTHCHECK` Docker utilise `live` : un SMTP absent ne redémarre plus le conteneur.

## Limites

- Le `traceparent` entrant est annoté mais ne devient pas le parent de la span serveur (pas de SDK OpenTelemetry).
- Pas de source maps envoyées à Sentry ; pas de breadcrumbs ni de suivi des performances côté Sentry.
