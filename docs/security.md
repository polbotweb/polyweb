# Sécurité

> **Projet** : Polyweb  
> **Stack** : Astro 6 (SSR) + better-auth + Drizzle/PostgreSQL  
> **Objectif** : OWASP Top 10, WCAG AAA, sécurité multicouches

---

## Table des matières

1. [Architecture de sécurité](#1-architecture-de-sécurité)
2. [Authentification & sessions](#2-authentification--sessions)
3. [En-têtes de sécurité HTTP](#3-en-têtes-de-sécurité-http)
4. [Protection CSRF](#4-protection-csrf)
5. [Sanitisation & XSS](#5-sanitisation--xss)
6. [Rate limiting](#6-rate-limiting)
7. [Validation des uploads](#7-validation-des-uploads)
8. [Audit & journalisation](#8-audit--journalisation)
9. [Validation des entrées](#9-validation-des-entrées)
10. [Variables d'environnement](#10-variables-denvironnement)

---

## 1. Architecture de sécurité

```text
Requête HTTP
  │
  ├─ Middleware (src/middleware.ts)
  │   ├─ Session injection (auth.api.getSession, timeout 5s)
  │   ├─ SVG Content-Disposition (XSS prevention)
  │   └─ En-têtes de sécurité (HSTS, X-Frame-Options, etc.)
  │
  ├─ Guards (src/lib/auth-guards.ts)
  │   ├─ requireAuth() → redirige les guests vers /sign-in
  │   └─ requireAdmin() → redirige non-admins vers /dashboard
  │
  ├─ Rate limiting
  │   ├─ better-auth (100 req/60s, /sign-in: 3/10s) → auth endpoints
  │   └─ Custom (src/lib/rate-limit.ts) → admin actions, uploads, exports
  │
  ├─ Validation (Zod + Astro Actions)
  │   ├─ Input validation avec z.string(), z.email(), z.url()
  │   ├─ Protocol validation (http/https only, pas de javascript:)
  │   └─ Sanitisation HTML (DOMPurify, 500 KB max)
  │
  └─ Audit (src/lib/audit.ts)
      └─ 49 types d'événements → table audit_log PostgreSQL
```

---

## 2. Authentification & sessions

**Bibliothèque** : [better-auth](https://www.better-auth.com/) v1.5.5

| Fonctionnalité | Détail |
| :-- | :-- |
| Stockage sessions | Cookies `httpOnly`, `secure`, signés |
| Hash mots de passe | Argon2 / bcrypt (better-auth built-in) |
| Vérification email | Flow email avec token, envoi via SMTP |
| Plugins actifs | `admin`, `organization`, `username` |
| Trusted origins | Validé via `BETTER_AUTH_URL` (protocole http/https vérifié, **erreur fatale si absente**) |

### Guards d'accès

```typescript
// src/lib/auth-guards.ts
requireAuth(Astro)   // → user + locale + authT, ou redirect /sign-in
requireAdmin(Astro)  // → idem + vérifie user.role === 'admin'
```

### Actions admin

```typescript
// src/actions/admin/_helpers.ts
assertAdmin(context)              // throw UNAUTHORIZED, FORBIDDEN, ou FORBIDDEN si banni
adminRateLimit(context, userId)   // throw TOO_MANY_REQUESTS
auditAdmin(context, userId, action, opts)  // log non-bloquant
```

---

## 3. En-têtes de sécurité HTTP

Définis dans `src/middleware.ts` et appliqués à **toutes les réponses** :

| En-tête | Valeur | Protection |
| :-- | :-- | :-- |
| `X-Content-Type-Options` | `nosniff` | MIME sniffing |
| `X-Frame-Options` | `DENY` | Clickjacking |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Fuite de referer |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | API device |
| `X-XSS-Protection` | `0` | Désactive filtre XSS legacy (peut causer des bugs) |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` (2 ans ; jamais sur la boucle locale) | Force HTTPS |

### CSP stricte et styles dynamiques (aucun `style=`)

La CSP Astro (`astro.config.mjs`, en-tête de réponse) n'autorise **ni `'unsafe-inline'` ni
`'unsafe-hashes'`** pour `style-src` ; les hashes ne couvrant pas les attributs, tout
attribut HTML `style="…"` serait bloqué (Lighthouse « Best Practices »). Règles :

| Cas | Mécanisme | Fichier |
| :-- | :-- | :-- |
| Valeur statique (`--stagger: 1`, `--gap`, masque, largeur sidebar, géométrie switch) | classe Tailwind arbitraire (`[--stagger:1]`) ou CSS du composant | composant |
| Valeur dynamique (particules, index, durée en prop, aperçus du thème) | `styleAttr({...})` / `styleText("a: b")` → `data-style`, appliqué en CSSOM (`style.setProperty`, non soumis à `style-src`) | `src/lib/ui/inline-style.ts`, `src/lib/ui/inline-style-dom.ts`, `src/scripts/inline-styles.ts` |
| Contenu masqué jusqu'au script (popover, select, menu, onglets de langue admin) | `hiddenUntilScript()` : attribut `hidden` (pas de flash sans JS) + `display:none` en CSSOM, puis `hidden` retiré | idem |
| Ratio d'aspect courant | classes `aspect-video`, `aspect-[4/3]`… ; ratio arbitraire via `styleAttr` | `AspectRatio.astro` |
| Accordéon (pas d'animation au chargement) | règle CSS `:not([data-animated])`, attribut posé par le script au premier basculement | `AccordionContent.astro` |

Les valeurs sont filtrées (propriété `--x`/`kebab-case` uniquement ; `;`, `{}`, `<>`, `\`, `/*`
rejetés). Les scripts de composants qui lisent leur style à l'initialisation appellent
`applyInlineStyle(el)` (idempotent) : aucun ordre d'exécution des modules n'est supposé.
HTML injecté côté client (`innerHTML`) : utiliser `data-style`, l'observateur l'applique.

Régressions : `tests/unit/inline-style.test.ts` (filtres + **aucun `style=` dans
`src/**/*.astro`**) et `tests/e2e/csp.spec.ts` (aucun événement `securitypolicyviolation`
sur les pages publiques, `data-style` effectivement appliqués). Les gabarits d'e-mail
(`src/smtp/`) ne sont pas concernés (pas de CSP côté client mail).

#### Faux positif WebKit : `style-src-attr` sur `<select>` (sample vide)

Avec Playwright 1.64.x (WebKit 27.2, build `webkit-2370`), **chaque `<select>`** — statique
ou créé par `document.createElement("select")`, même non inséré — émet un événement
`securitypolicyviolation` `style-src-attr` / `blockedURI: inline` avec un **`sample` vide**,
sans aucun attribut `style=` dans notre code. Chromium et Firefox ne signalent rien.

- **Cause (moteur, pas le projet)** : régression WebKit 321159@main (bug 322676) :
  `HTMLSelectElement::didAddUserAgentShadowRoot` pose `style="text-overflow:inherit"` sur un
  `<slot>` de son shadow tree UA *avant* de l'y insérer ; l'exemption CSP des shadow trees UA
  (`isInUserAgentShadowTree()`) ne s'applique donc pas encore.
- **Suivi amont** : [WebKit bug 327212](https://bugs.webkit.org/show_bug.cgi?id=327212)
  (corrigé dans 324283@main ; doublon 327752) ;
  [microsoft/playwright#43416](https://github.com/microsoft/playwright/issues/43416) et
  [#43617](https://github.com/microsoft/playwright/issues/43617) : correctif attendu avec le
  prochain roll WebKit de Playwright (build r2383 ou plus).
- **Traitement dans `tests/e2e/csp.spec.ts`** : filtre ciblé — on ignore uniquement les
  événements qui cumulent `violatedDirective === 'style-src-attr'`, `sample` vide **et**
  `target` instance de `HTMLSelectElement`. Toute autre violation (dont un vrai `style=` sur un
  `<select>`, qui aurait un `sample` non vide) fait toujours échouer le test. On n'utilise
  **pas** `bypassCSP: true` (contournement suggéré en amont) : il désactiverait le test.
- **À retirer** quand la version de Playwright embarquera un WebKit ≥ r2383 : supprimer le
  filtre, relancer `pnpm exec playwright test tests/e2e/csp.spec.ts --project=webkit`.

### SVG XSS Prevention

Les fichiers SVG uploadés (`/uploads/*.svg`) sont servis avec :

- `Content-Disposition: attachment` — force le téléchargement au lieu du rendu
- `Content-Type: image/svg+xml` — empêche l'interprétation HTML
- Détection case-insensitive (`.svg`, `.SVG`, `.Svg` — tous interceptés)

---

## 4. Protection CSRF

### Contrôle d'Origin maison (`src/lib/security/origin-check.ts`, H5)

`security.checkOrigin` d'Astro est désactivé et remplacé par `isForbiddenCrossOriginRequest`
(appelé en tête du middleware) pour pouvoir exempter l'API à jetons. Une requête non sûre
(POST, PUT, PATCH, DELETE) est refusée en **403** :

- si elle porte un `Origin` différent du site, **quel que soit son Content-Type** — y compris
  `application/json` (un `fetch` JSON cross-site avec cookies n'est donc plus protégé seulement par
  le preflight CORS) ;
- si le navigateur la déclare `Sec-Fetch-Site: cross-site` ;
- si elle est de type formulaire (`application/x-www-form-urlencoded`, `multipart/form-data`,
  `text/plain`) ou sans Content-Type, **sans** Origin de même origine.

Même origine : `Origin` égale l'origine d'`Astro.url`, ou l'hôte d'`Origin` égale l'en-tête `Host`
reçu (multi-site, voir §12). Une requête serveur à serveur sans `Origin` ni `Sec-Fetch-Site` et au corps
non « formulaire » (webhooks de paiement signés, outils) reste acceptée : elle ne porte aucun cookie
de navigateur et l'endpoint l'authentifie lui-même (signature, jeton).

Exemptions : `/api/v1/*` avec `Authorization: Bearer …` (non forgeable par un formulaire),
le POST « un clic » RFC 8058 sur le chemin exact de désinscription (jeton signé expirant, action
idempotente) et `POST /api/csp-report` (compteur agrégé, sans cookie ni effet).

Tests : `tests/unit/hardening/csrf-contract.test.ts` (contrat sur toutes les routes mutantes, dont un
POST JSON cross-origin refusé) et `tests/unit/origin-check.test.ts`.

### Astro Actions (POST)

Les `defineAction()` d'Astro 6 incluent une protection CSRF implicite :

- Vérification de l'origine de la requête par le contrôle maison ci-dessus (même règle que les endpoints)
- Les actions sont exposées comme endpoints publics (`/_actions/{name}`) — les mêmes vérifications d'autorisation que pour les endpoints API s'appliquent

### better-auth

- Cookie `__Secure-` avec `SameSite=Lax`
- Validation des trusted origins côté serveur

### Points d'attention

- Les requêtes GET **ne sont pas protégées** par CSRF — ne jamais faire d'action state-changing via GET
- Les endpoints GET authentifiés (`/api/export-data`, `/api/audit-export`) utilisent des vérifications de session + rate limiting comme protection complémentaire
- Le contrôle d'Origin s'appuie sur l'en-tête `Origin` envoyé par le navigateur — les clients API (curl, Postman) qui utilisent un cookie de session doivent le fournir explicitement ; les intégrations passent par `/api/v1/*` en Bearer

---

## 5. Sanitisation & XSS

### DOMPurify (`src/lib/sanitize.ts`)

```typescript
sanitizeHtml(dirty: unknown): string
```

| Paramètre | Détail |
| :-- | :-- |
| Tags autorisés | `p`, `strong`, `em`, `a`, `ul`, `ol`, `li`, `h1`–`h6`, `blockquote`, `img`, `br`, `hr`, `table`, `code`, `pre`, `span`, `div`, `figure`, `sub`, `sup`, `mark`, `small` |
| Attributs autorisés | `href`, `src`, `alt`, `title`, `class`, `id`, `target`, `rel`, `width`, `height`, `colspan`, `rowspan`, `loading` |
| Taille max | 500 000 caractères (≈500 KB) — au-delà, retourne `""` |
| Input non-string | Retourne `""` |

### Auto-escaping Astro

Les expressions `{}` dans les templates `.astro` sont automatiquement échappées par le framework :

```astro
<span>{user.name}</span>  <!-- safe — auto-escaped -->
```

### Email templates

Les templates email (`src/smtp/templates/layout.ts`) utilisent une fonction `esc()` manuelle pour échapper les variables interpolées dans le HTML généré côté serveur.

---

## 6. Rate limiting

### Double couche

| Couche | Scope | Implémentation |
| :-- | :-- | :-- |
| **better-auth** (built-in) | Auth endpoints | 100 req/60s global, `/sign-in/email`: 3/10s |
| **Custom** (`src/lib/rate-limit.ts`) | Admin actions, uploads, exports | Sliding window in-memory |

### Endpoints et limites custom

| Endpoint | Clé | Window | Max |
| :-- | :-- | --: | --: |
| `POST /api/upload` | `upload:{ip}` | 60s | 10 |
| `GET /api/export-data` | `export:{userId}` | 60s | 5 |
| Admin actions (CMS) | `admin-{scope}:{userId}` | 60s | 30 |

> **Limitation** : le store est en mémoire process-local. En déploiement multi-instance, chaque nœud a son propre compteur. Migration Redis recommandée pour le scaling.

Voir [rate-limit.md](rate-limit.md) pour le détail de l'API.

---

## 7. Validation des uploads

**Fichier** : `src/media/upload.ts`

| Contrôle | Détail |
| :-- | :-- |
| Auth obligatoire | Session vérifiée |
| Rate limit | 10 uploads / 60s par IP |
| Type MIME | Magic bytes (pas l'extension) — JPEG, PNG, WebP, AVIF, ICO, SVG |
| Taille max | 2 MB par défaut |
| Fichier vide | Rejeté (`file.size === 0`) |
| SVG | Sanitisé via DOMPurify avant écriture |
| Nommage | Hash SHA-256 — empêche les collisions et la prédiction |
| Path traversal | Regex `^/uploads/[a-zA-Z0-9_\-/]+\.[a-zA-Z0-9]+$` |
| Suppression ciblée | `oldUrl` restreint au répertoire du type d'upload (pas de suppression cross-type) |
| Messages d'erreur | Génériques — ne révèlent pas le type MIME détecté |

---

## 8. Audit & journalisation

49 types d'actions audités, incluant les tentatives échouées (`_FAILED`) pour les opérations d'authentification.

Voir [audit.md](audit.md) pour le détail complet.

### Logs d'échec auth

| Action | Événement loggé |
| :-- | :-- |
| `/sign-in/email` échoué | `SIGN_IN_FAILED` |
| `/sign-up/email` échoué | `SIGN_UP_FAILED` |
| `/change-password` échoué | `PASSWORD_CHANGE_FAILED` |
| `/reset-password` échoué | `PASSWORD_RESET_COMPLETE_FAILED` |

### Métadonnées d'audit

- Type validé (`typeof string`)
- Longueur limitée (≤255 caractères par valeur)
- Extraction IP : `x-forwarded-for` puis `x-real-ip`, avec validation IPv4/IPv6

---

## 8b. Escalade de privilège — admin global vs. organisations

**Comportement par conception** (voir `src/actions/blog/_helpers.ts` → `assertBlogPermission`) :

> Un utilisateur avec `role === "admin"` (admin **global** de la plateforme) est traité comme **superuser** et peut agir sur **n'importe quel tenant**, y compris créer/éditer/supprimer/modérer le contenu d'une organisation dont il **n'est pas membre**. `createBlogPost` / `updateBlogPost` acceptent un `organizationId` fourni par le client et l'admin global peut cibler n'importe quelle org.

**Menace associée** : si la session d'un admin global est compromise (vol de cookie, XSS sur l'admin), l'attaquant pilote le contenu de **toutes** les organisations. Il n'y a pas de séparation des devoirs entre « admin plateforme » et « admin contenu d'org ».

**Mitigations en place** :
- Le bypass est **précédé** de la vérification `user.banned` (compte suspendu → `FORBIDDEN`).
- Toute action passe par `assertBlogPermission` (RBAC) + `blogRateLimit` + `auditBlog` (traçabilité).
- Les écritures sont auditées (`BLOG_POST_*`, `BLOG_COMMENT_*`, etc.) → détection a posteriori.

**Recommandations (si le modèle de menace évolue)** :
- Remplacer le `if (user.role === "admin") return user;` par un `assertOrgMembership()` **même pour les admins** si une isolation stricte org↔org est requise.
- Ou introduire un rôle dédié `platform-operator` distinct de `admin` (owner/admin d'org), avec permissions explicites et non héritées.
- Ajouter une alerte/notification sur les mutations de contenu d'org par un admin global (surveillance).

> Ce comportement est **délibéré** (opérateurs de plateforme devant intervenir sur n'importe quelle org) et **documenté ici** pour ne pas être confondu avec un bug. Toute modification doit être validée par le threat model.

---

## 9. Validation des entrées

### Zod schemas (Astro Actions)

Toutes les actions admin utilisent des schemas Zod stricts :

| Champ | Validation |
| :-- | :-- |
| URLs (navigation) | `http://`, `https://`, `/`, `#`, `mailto:` uniquement |
| URLs (site settings) | `http://`, `https://`, `/` uniquement |
| URLs (contact map) | `http://`, `https://` uniquement (via `z.url()` + refine) |
| Email | `z.email()` + max 254 chars |
| Coordonnées GPS | Regex décimal + bornes (`-90..90`, `-180..180`) |
| Pagination | `offset ≥ 0`, `1 ≤ limit ≤ 100` (bornes forcées côté serveur) |

### SQL Injection

- **Drizzle ORM** : requêtes paramétrées par défaut
- **CLI commands** : validation regex `^[a-zA-Z_][a-zA-Z0-9_]*$` pour les noms de tables/colonnes dans `db:compare` et `db:sync`

---

## 10. Variables d'environnement

| Variable | Usage | Sensible |
| :-- | :-- | :-- |
| `BETTER_AUTH_SECRET` | Signature des cookies / tokens | ✅ |
| `BETTER_AUTH_URL` | URL de base pour les liens (emails, redirections) | ⚠️ protocole validé, **obligatoire** |
| `DATABASE_URL` | Connexion PostgreSQL | ✅ |
| `SMTP_FROM_EMAIL` | Adresse expéditeur | Non |
| `SMTP_FROM_NAME` | Nom expéditeur | Non |
| `BREVO_API_KEY` / `RESEND_API_KEY` | API keys SMTP | ✅ |
| `SMTP_HOST/PORT/USER/PASS` | Credentials Nodemailer | ✅ |
| `ALLOWED_HOSTS` | Hôtes supplémentaires (virgules) ajoutés à `security.allowedDomains`, lus au build ; voir §12 | Non |

> **Règle** : jamais de secret dans le code source. Toutes les variables sensibles sont lues depuis `.env` (non versionné).

---

## 11. Audit des dépendances (`pnpm audit --prod`)

Le job CI `security-audit` (séparé, `pnpm audit --prod --audit-level=moderate`) bloque le déploiement.
Mises à jour appliquées le 2026-10-18 (validées par l'utilisateur) : `astro` 7.4.0, `@astrojs/node` 11.1.8
(smol-toml retiré de la chaîne vulnérable), `nodemailer` ^10.0.6 (types fournis par le paquet),
`sharp` ^0.35.5, correctifs de lockfile (devalue, dompurify ≥ 3.4.16, source-map-js 1.2.2,
brace-expansion 5.0.12, ip-address 10.7.4) et override pnpm
`@esbuild-kit/core-utils>esbuild: >=0.25.0` (chaîne drizzle-kit, paquet `@esbuild-kit` abandonné qui
figeait esbuild 0.18.20). Résultat : `pnpm audit --prod` → aucune vulnérabilité connue.

> `astro` 7.4 exige **Node ≥ 22.22.0** (les environnements de build/exécution doivent suivre).

### http-cache-semantics — GHSA-ch52-4w7c-c8xp

- **Avis** : divulgation possible de réponses en cache entre utilisateurs via `max-stale`
  (sévérité haute). Plage vulnérable `<= 4.2.0`, **aucune version corrigée déclarée** dans l'avis.
- **Exposition** : dépendance transitive d'`astro`, utilisée uniquement par
  `astro/dist/assets/build/remote.js` (cache des images distantes **au build**), pas par le
  rendu des requêtes à l'exécution. Aucune réponse utilisateur ne transite par ce cache : risque
  pratique faible pour Polyweb.
- **État au 2026-10-18** : `astro` 7.4.0 installe `http-cache-semantics` **4.3.0** (publiée le
  2026-10-04), hors de la plage vulnérable ; l'audit ne la signale plus. Aucun `ignore` n'est donc
  configuré. L'avis ne déclarant pas 4.3.0 comme correctif, ce point est à re-vérifier : si l'avis est
  élargi à 4.3.x sans correctif, l'ignorer explicitement (`pnpm.auditConfig.ignoreGhsas`) avec la
  justification d'exposition ci-dessus, et le retirer dès qu'un correctif est publié.

### picomatch — GHSA-fc5q-39xc-vjpf (exception documentée)

- **Avis** : ReDoS de `picomatch` via un motif glob à branche unique (sévérité haute). Plage vulnérable
  `<= 4.0.7`, **aucune version corrigée publiée** (4.0.7 est la dernière). L'avis a été retiré par GitHub
  le 2026-11-18 à 16:38 (heure de Paris) peu après sa publication ; l'exception reste en place au cas où il serait republié.
- **Exposition** : dépendance transitive d'Astro uniquement — `@astrojs/internal-helpers`
  (`create-filter`, filtres include/exclude des intégrations), `@vercel/nft` / `@rollup/pluginutils`
  (traçage des fichiers **au build**) et `unstorage > anymatch` (options `ignore` des pilotes). Dans tous
  les cas, les **motifs sont définis dans le code ou la configuration**, jamais à partir d'une entrée
  utilisateur : un ReDoS exigerait de pouvoir écrire le motif. Risque pratique nul pour Polyweb.
- **Mécanisme** : `pnpm.auditConfig.ignoreGhsas: ["GHSA-fc5q-39xc-vjpf"]` dans `package.json`
  (mécanisme officiel de pnpm, vérifié avec pnpm 10.34, version utilisée par la CI). Seul **cet** avis
  est ignoré : tout autre avis `moderate` ou plus fait toujours échouer `pnpm audit --prod --audit-level=moderate`
  et donc le job `Security Audit` (vérifié sur un projet témoin : l'avis ignoré disparaît, les autres
  restent et le code de sortie vaut 1).
- **Retrait** : supprimer l'entrée **dès qu'une version corrigée de picomatch est publiée** (mise à jour
  par lockfile ou `pnpm.overrides`), ou dès qu'Astro ne l'utilise plus. Une routine quotidienne de veille
  (jours ouvrés, ~9 h Paris) surveille la publication du correctif et l'état de l'avis.

### Avis de décembre 2026 (chaîne `@astrojs/vercel`)

Le 2026-12-02, `pnpm audit --prod --audit-level=moderate` a signalé de nouveaux avis, tous corrigés
en amont, tous transitifs de `@astrojs/vercel` (et, pour une partie, de `@sentry/node` / `puppeteer-core`) :

| Paquet | Plancher | Avis (exemples) |
|:--|:--|:--|
| `cross-spawn@7` | `^7.1.2` | GHSA-ghv9-86vm-4v8m (critique, injection de commande Windows) |
| `minimatch@11` | `^11.0.10` | GHSA-cf2h-pxjq-68xw, GHSA-c859-jr93-m5j4, GHSA-hqmv-qgp3-jx75 |
| `glob@14` | `^14.0.7` (`@vercel/nft>glob`, `@sentry/bundler-plugins>glob`) | GHSA-qxr8-q827-836c |
| `ws@8` | `^8.23.1` | GHSA-37g9-w4hg-h9qr (épuisement mémoire) |
| `tar` (sous `@mapbox/node-pre-gyp`) | `^8.0.2` (résolu en 8.0.5) | notamment GHSA-25mm-r35j-6hgm, GHSA-mhqm-9wj8-w7r4, GHSA-jmj2-9c5q-vw73, GHSA-7c32-79xj-j3jp |

- **D'abord** : rafraîchissement de lockfile dans l'intervalle déjà déclaré (`@astrojs/vercel` `^11.0.16` → 11.0.22, `@vercel/nft` 1.11.18, `glob` 14.0.7). Cela a fait disparaître l'avis critique sur `cross-spawn` et une partie des chemins, mais `ws@8.22`, `minimatch@11.0.3` (via Sentry), `glob@14.0.3` et `tar@7` restaient.
- **Overrides** (même approche que les correctifs antérieurs) : planchers ci-dessus, portés étroits (`cross-spawn@7`, `minimatch@11`, `ws@8`, `@mapbox/node-pre-gyp>tar` plutôt qu'un écrasement global de `tar`). `@mapbox/node-pre-gyp` 2.0.3 déclare `tar` `^7.4.0` ; le passage à `tar` 8 est donc un dépassement de plage, vérifié par `pnpm build` et `pnpm build:vercel` (traçage `@vercel/nft`).
- **État au 2026-12-02** : `pnpm audit --prod --audit-level=moderate` → aucune vulnérabilité connue.
- **Retrait** : supprimer chaque override dès que le paquet parent exigera le plancher (ou un successeur).


### Revue H16 (2026-12-06) et procédure pour un nouvel avis

Revue faite au moment de la PR de durcissement :

- **Nouveaux avis** : `mongodb` < 7.9 (critique / haute / modérée, pair optionnel de `better-auth`,
  jamais installé ni utilisé par Polyweb) → override `better-auth>mongodb: ^7.9.0` ; `css-what` < 8.1
  (modérée, ReDoS, transitif d'`astro` / `astro-icon` via `svgo`) → override `css-what: ^8.1.0`
  (dépassement de plage 7 → 8 vérifié : `svgo` optimise toujours les feuilles de style et sélecteurs,
  `pnpm build` passe).
- **Overrides retirés** (la résolution naturelle donne déjà la version corrigée) : `zod@^4`,
  `puppeteer`, `@vercel/nft>glob`, `proxy-addr`, `compression`, `body-parser@1`, `fast-uri@3`,
  `postcss-selector-parser@7`, `follow-redirects`, `fast-xml-parser`, `cross-spawn@7`,
  `minimatch@11`, `ws@8`, `dompurify`. Lockfile rafraîchi (`follow-redirects` 1.16.3, `joi` 18.3.2,
  `ws` 7.5.15 / 8.23.2).
- **Conservés** (encore nécessaires) : `axe-core` (épinglé pour pa11y), `@esbuild-kit/core-utils>esbuild`,
  `puppeteer-core`, `@vercel/routing-utils>path-to-regexp`, `tmp`, `@lhci/cli>uuid`,
  `@sentry/bundler-plugins>glob`, `qs`, `get-uri>basic-ftp`, `@emnapi/*`, `@mapbox/node-pre-gyp>tar`.
  L'exception picomatch (`ignoreGhsas`) reste en place (voir plus haut).
- **Résultat** : `pnpm audit --prod` → aucune vulnérabilité connue. Hors production, `pnpm audit`
  signale encore 3 avis modérés d'outillage (`minimatch` 10 via `@typescript-eslint`, `glob` 7 via
  `@lhci/cli > rimraf`), sans exposition à l'exécution ; ils seront levés par les mises à jour amont.

### Revue de décembre 2026 — passage à Node 26 LTS (2026-12-23)

- **Nouveaux avis** : `parse5` < 8.1.1 (GHSA-wp8c-jm64-5g84, transitif de `jsdom` via `isomorphic-dompurify`) → override `jsdom>parse5: ^8.1.1` ; `domutils` < 4.1.0 (6 avis, transitif de `css-select`) → override `css-select>domutils: ^4.1.0`.
- **Résultat** : `pnpm audit --prod --audit-level=moderate` → aucune vulnérabilité connue.

**Procédure pour un nouvel avis** (le job `Security Audit` échoue) :

1. `pnpm audit --prod` : noter paquet, plage vulnérable, version corrigée et chemin (`pnpm why <paquet>`).
2. D'abord une mise à jour dans les plages déclarées : `pnpm update --depth Infinity <paquet>`.
3. Sinon, une entrée **ciblée** dans `pnpm.overrides` (`parent>enfant` ou `paquet@majeure`), jamais
   un écrasement global si un parent seul est concerné ; vérifier tout dépassement de plage majeure
   (`pnpm build`, `pnpm build:vercel`, tests concernés).
4. Sans correctif publié : évaluer l'exposition ; si elle est nulle, `pnpm.auditConfig.ignoreGhsas`
   avec la justification ici même et un critère de retrait daté.
5. Consigner la décision dans cette section, relancer `pnpm qa`, puis retirer l'override dès que la
   résolution naturelle suffit (revue à chaque lot).

---

## 12. Hôtes autorisés (`security.allowedDomains`, `ALLOWED_HOSTS`)

Depuis `@astrojs/node` 11.1.8, l'en-tête `Host` (et `X-Forwarded-Host`) n'alimente `Astro.url` que
s'il correspond à `security.allowedDomains` ; sinon Astro replie sur `localhost:<port>` (protection
contre l'injection d'en-tête Host). `astro.config.mjs` construit la liste au build :

- l'hôte de `SITE_URL` ;
- `localhost` et `127.0.0.1` si `SITE_URL` est une adresse de boucle locale (dev, preview, E2E) ;
- les hôtes de `ALLOWED_HOSTS` (séparés par des virgules), à renseigner pour chaque domaine
  multi-site servi par l'instance.

Le contrôle CSRF par Origin (`src/lib/security/origin-check.ts`) accepte une requête si son Origin
égale l'origine d'`Astro.url` **ou** si l'hôte de l'Origin égale l'en-tête `Host` reçu : un formulaire
servi sur un hôte non listé reste utilisable, et une requête forgée depuis un autre site (Origin de
l'attaquant, Host de la cible) reste refusée. Lister les domaines dans `ALLOWED_HOSTS` reste
recommandé pour que `Astro.url` reflète le domaine réellement servi.

## 13. Banque : identifiants d'agrégateur, fichiers et exports

- **Identifiants GoCardless par organisation** : scellés par `core/secrets` (chiffrement authentifié, finalité `banking.feed.gocardless`), jamais renvoyés au navigateur (`publicFeedView` n'expose qu'un indice masqué et `hasCredentials`), jamais journalisés ni audités en clair. Flux désactivés par défaut. GoCardless n'accepte plus de nouvelles inscriptions Bank Account Data depuis juillet 2025 (comptes existants seulement).
- **Fichiers de relevé** : taille et nombre de lignes plafonnés par organisation, XML sans DTD ni entité (XXE, « billion laughs »), stockage privé `banking/{org}/imports/…` (`cache-control: private, no-store`), purge après la durée de conservation.
- **Export CSV du grand livre** : cellules commençant par `=`, `+`, `-`, `@`, tabulation ou retour chariot préfixées d'une apostrophe (injection de formules, OWASP).
- **Cloisonnement** : chaque action vérifie la permission `banking:*` / `accounting:*` **et** l'organisation ; toutes les requêtes filtrent par `organization_id`. Séparation des tâches : l'auteur d'un rapprochement avec perte/profit soumis à approbation ne peut pas l'approuver (sauf administrateur plateforme). Voir [banque](./banking.md).

