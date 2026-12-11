# Rate Limiting

> **Fichiers** : `src/lib/rate-limit.ts`, `src/lib/store.ts` (stores partagés, H2)  
> **Tests** : `tests/unit/rate-limit.test.ts`, `tests/integration/hardening/shared-store.test.ts`

---

## Objectif

Rate limiter à fenêtre fixe, **partagé entre instances via PostgreSQL** (décision D1, sans Redis), pour les endpoints non-auth (admin actions, uploads, exports). Complémentaire au rate limiter built-in de better-auth qui protège les endpoints d'authentification.

---

## API

### `checkRateLimitEffect(key, opts, ctx?)` / `checkRateLimit(key, opts, ctx?): Promise<RateLimitResult>`

Le programme Effect est la forme de référence (routes `apiRoute`, actions) ; `checkRateLimit` en est
l'enveloppe `Promise`. `ctx.organizationId` active les plafonds propres à l'organisation.

```typescript
import { checkRateLimit } from '@/lib/rate-limit';

const rl = await checkRateLimit(`upload:${ip}`, { window: 60, max: 10 });
if (!rl.allowed) {
  // HTTP 429 avec Retry-After
  const retryAfter = Math.ceil((rl.resetAt - Date.now()) / 1000);
}
```

### Paramètres

| Paramètre | Type | Description |
| :-- | :-- | :-- |
| `key` | `string` | Identifiant unique — typiquement `{scope}:{userId}` ou `{scope}:{ip}` |
| `opts.window` | `number` | Durée de la fenêtre en **secondes** |
| `opts.max` | `number` | Nombre max de requêtes dans la fenêtre |

### Retour (`RateLimitResult`)

| Champ | Type | Description |
| :-- | :-- | :-- |
| `allowed` | `boolean` | `true` si la requête est autorisée |
| `remaining` | `number` | Nombre de requêtes restantes dans la fenêtre |
| `resetAt` | `number` | Timestamp (ms) de réinitialisation de la fenêtre |

---

## Utilisation dans le projet

### Double couche de protection

| Couche | Scope | Endpoints | Implémentation |
| :-- | :-- | :-- | :-- |
| **better-auth** | Auth | `/sign-in`, `/sign-up`, `/sign-out`, etc. | 100 req/60s global, 3/10s pour `/sign-in/email` |
| **Custom** | Non-auth | Admin CMS, uploads, exports | `checkRateLimit()` in-memory |

### Limites configurées

| Endpoint | Clé | Window | Max | Fichier |
| :-- | :-- | --: | --: | :-- |
| `POST /api/upload` | `upload:{ip}` | 60s | 10 | `src/pages/api/upload.ts` |
| `GET /api/export-data` | `export:{userId}` | 60s | 5 | `src/pages/api/export-data.ts` |
| Admin actions (toutes) | `admin-{scope}:{userId}` | 60s | 30 | `src/actions/admin/_helpers.ts` |

### Scopes admin

Le `scope` dans `adminRateLimit()` est différencié par domaine pour éviter qu'une action CMS ne bloque une autre :

```typescript
adminRateLimit(context, user.id, "nav");   // clé: admin-nav:{userId}
adminRateLimit(context, user.id, "site");  // clé: admin-site:{userId}
adminRateLimit(context, user.id, "pages"); // clé: admin-pages:{userId}
```

---

## Architecture interne

- **Store partagé** (`STORE_BACKEND=postgres`, défaut hors tests) : une ligne par clé dans
  `rate_limit_buckets`, incrémentée par un seul `INSERT … ON CONFLICT DO UPDATE` (fenêtre fixe
  remise à zéro à l'expiration) : aucune course entre instances, aucun verrou applicatif.
- **Repli** : si Postgres est injoignable, compteur mémoire local (10 000 clés au plus, refus si saturé
  — fail-closed), avec un avertissement journalisé au plus une fois par minute.
- **Clés bornées** : au-delà de 300 caractères, préfixe + empreinte SHA-256.
- **Plafonds par organisation** : *Exploitation → Limites de débit* (`rateLimits`, par périmètre =
  segment avant le premier `:`), bornés par les limites plateforme ; défaut = valeurs du code.
- **Purge** : les compartiments expirés sont supprimés par le cron `housekeeping`.
- **Tests** : `STORE_BACKEND=memory` sous Vitest (`resetRateLimiter()` vide le store).

Le cache applicatif suit le même principe : valeurs en L1 mémoire par instance, **invalidation
partagée** via `cache_invalidations` (chaque instance rejoue le journal au plus tard `CACHE_SYNC_MS`,
défaut 2 s, avant de servir une entrée).

---

## Tests

`tests/unit/rate-limit.test.ts` — 7 tests :

- Autorise les requêtes sous le seuil
- Bloque au-delà du max
- Reset après expiration de la fenêtre
- Clés indépendantes (pas de cross-contamination)
- Retourne `remaining` correct
- `resetAt` est dans le futur
- Requêtes successives décrémentent `remaining`
