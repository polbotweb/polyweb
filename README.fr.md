# Atomic

[EN](./README.md) | [**FR**](./README.fr.md) | [AR](./README.ar.md) | [ES](./README.es.md)

Application web SSR full-stack — authentification, organisations, CMS, médias, SMTP et i18n sur 4 locales.

_Ce README est généré automatiquement pour fournir un contexte complet à l'IA._

## Sommaire

- [Vue d'ensemble](#vue-densemble)
- [Démarrage](#démarrage)
- [Système de design](#système-de-design)
- [Base de données](#base-de-données)
- [Authentification](#authentification)
- [Contenu et CMS](#contenu-et-cms)
- [Médias](#médias)
- [Email et notifications](#email-et-notifications)
- [Internationalisation](#internationalisation)
- [CI/CD et qualité](#cicd-et-qualité)

## Vue d'ensemble

Application web SSR multi-langue avec authentification complète, gestion d'organisations, CMS, médias et audit trail.

- ⚡ **Astro 6** (SSR, `@astrojs/node`) — Rendu côté serveur, Tailwind CSS 4, TypeScript
- 🔐 **better-auth** — Email/mot de passe, vérification email, organisations, rôles, impersonation admin
- 🗄️ **Drizzle ORM** + **PostgreSQL 16** — Migrations type-safe, loaders, recherche plein texte
- 🎨 **Starwind** — 47+ composants UI Astro accessibles
- 🌍 **i18n** — fr, en, es, ar (RTL) avec routes localisées
- 🛒 **Achats** — fournisseurs, commandes, approbations, rapprochement 3 voies, SEPA, e-factures, punch-out (voir `docs/purchasing.md`)
- 🏦 **Banque** — import de relevés (CAMT.053, OFX, MT940, CSV), règles d’appariement, rapprochement avec lettrage, grand livre banque alimentant le FEC, versements Stripe, flux GoCardless optionnels (voir `docs/banking.md`, `docs/accounting.md`)
- 📤 **Exports et imports** — CSV, XLSX, ODS, JSON, NDJSON, ZIP (écrivains maison, en flux), formats par organisation, modèles, planifications, téléchargements signés, protection contre l’injection de formules, imports de référentiels avec simulation et annulation, API v1 (voir `docs/exports.md`, `docs/imports.md`)
- 🔎 **Recherche globale** — palette admin Ctrl/Cmd-K et pages, tolérante aux accents et aux fautes (PostgreSQL `unaccent` + `pg_trgm`), filtrée par permissions et organisation, synonymes, épinglage, analytique ; recherche publique séparée `/{lang}/search` (voir `docs/search.md`)
- 🚦 **Production et exploitation** — contrôle des variables au démarrage, `/api/health/live` + `/ready`, identifiants de requête, maintenance et drapeaux, crons verrouillés (Postgres) et journalisés (`cron_runs`), sauvegardes chiffrées hors machine, registre RGPD export / effacement, 2FA exigible par organisation et durée de session plafonnée, écrans « Exploitation » ; runbooks d’incident dans `docs/runbooks/`, voir `docs/ops.md`, `docs/gdpr.md`. Nouvel avis de sécurité : `pnpm audit --prod`, mise à jour ou entrée ciblée `pnpm.overrides`, consignée dans `docs/security.md` §11, puis `pnpm qa`
- 📋 **CMS** — Pages, sections JSON typées, navigation, scheduling, versioning, import/export
- 📁 **Médias** — Upload, traitement Sharp, organisation en dossiers
- 📧 **SMTP** — Brevo / Resend / Nodemailer + file morte de mails
- 🛡️ **Sécurité** — Audit trail, rate limiting, sanitization des inputs
- ✅ **Tests** — 741 Vitest + 34 scénarios E2E Playwright × 3 navigateurs

### Stack technique

| Technologie | Rôle |
|:--|:--|
| **Astro 6** (`@astrojs/node`) | Framework SSR |
| **better-auth** | Auth, organisations, sessions |
| **Drizzle ORM** + **PostgreSQL 16** | Base de données |
| **Tailwind CSS 4** + **Starwind** | Design system (47+ composants) |
| **Vitest** + **Playwright** | Tests unitaires, intégration & E2E |
| **GitHub Actions** | CI/CD |

## Démarrage

### Prérequis

- **Node.js** >= 26.0.0
- **pnpm** >= 10
- **PostgreSQL** >= 16

### Installation

```bash
pnpm install
cp .env.example .env
pnpm db:migrate
pnpm dev
```

### Variables d'environnement

| Variable | Description |
|:---------|:------------|
| `DB_ENV` | Active DB environment (LOCAL | PROD | TEST) |
| `DATABASE_URL_LOCAL` | PostgreSQL connection URL — local environment |
| `DATABASE_URL_PROD` | PostgreSQL connection URL — production environment |
| `DATABASE_URL_TEST` | PostgreSQL connection URL — test suite |
| `BETTER_AUTH_SECRET` | Auth secret key (min. 32 random chars) |
| `BETTER_AUTH_URL` | Public URL of the application (used by better-auth) |
| `SITE_URL` | Canonical URL used by Astro / sitemap |
| `SMTP_PROVIDER` | Email provider: BREVO | RESEND | NODEMAILER |
| `SMTP_FROM_EMAIL` | Sender email address |
| `SMTP_FROM_NAME` | Sender display name |
| `SMTP_HOST` | SMTP server hostname (Nodemailer only) |
| `SMTP_PORT` | SMTP server port, e.g. 587 (Nodemailer only) |
| `SMTP_SECURE` | Enable TLS/SSL — true | false (Nodemailer only) |
| `SITE_NAME` | ═════════════════════════ Polyweb — plateforme CMS ═════════════════════════ |
| `POLYWEB_SIGNING_SECRET` | Obligatoire en production (sinon BETTER_AUTH_SECRET est utilisé). |
| `CRON_SECRET` | Secret des routes /api/cron/* (en-tête Authorization: Bearer …) |
| `ASTRO_ADAPTER` | Adaptateur Astro ( node | vercel ) |
| `STORAGE_DRIVER` | Stockage des médias (brique e) : local | s3 | r2 |
| `SEARCH_DRIVER` | Recherche (brique k) : postgres | meilisearch | pagefind |
| `PAYMENTS_ENABLED` | Paiements (module optionnel) |

### Alias TypeScript

- `@/*` → `./src/*`
- `@styles/*` → `./src/styles/*`
- `@layouts/*` → `./src/layouts/*`
- `@components/*` → `./src/components/*`
- `@atoms/*` → `./src/components/atoms/*`
- `@molecules/*` → `./src/components/molecules/*`
- `@organisms/*` → `./src/components/organisms/*`
- `@wow/*` → `./src/components/wow/*`
- `@assets/*` → `./src/assets/*`
- `@starwind/*` → `./src/lib/starwind/*`
- `@i18n/*` → `./src/i18n/*`
- `@pages/*` → `./src/components/pages/*`
- `@lib/*` → `./src/lib/*`
- `@database/*` → `./src/database/*`
- `@smtp/*` → `./src/smtp/*`
- `@media/*` → `./src/media/*`

## Système de design

### Fichiers

```
src/components/
accounting/
  admin/
admin/
  DraftPreviewLinkButton.astro
  ForceReleaseLockButton.astro
  MarkdownEditor.astro
atoms/
  accordion/
  alert/
  alert-dialog/
  aspect-ratio/
  avatar/
  badge/
  breadcrumb/
  button/
  button-group/
  card/
  carousel/
  checkbox/
  collapsible/
  container/
  dialog/
  dropdown/
  dropzone/
  icon-picker/
  image/
  input/
  input-group/
  input-otp/
  item/
  kbd/
  label/
  media-picker/
  native-select/
  pagination/
  popover/
  progress/
  prose/
  radio-group/
  select/
  separator/
  sheet/
  sidebar/
  skeleton/
  slider/
  spinner/
  switch/
  table/
  tabs/
  textarea/
  theme-toggle/
  toast/
  toggle/
  tooltip/
  video/
auth/
  ActiveSessions.astro
  SecuritySettings.astro
  SignInAlternatives.astro
banking/
  admin/
blocks/
  BlockEditor.astro
  BlockRenderer.astro
blog/
  AdminModerationQueue.astro
  AdminPostForm.astro
  AdminPostList.astro
  AdminTaxonomyManager.astro
  ArticleProgressBar.astro
  AuthorCard.astro
  BlogAdminPage.astro
  CategoryFilterBar.astro
  CommentForm.astro
  CommentSection.astro
  CommentThreadItem.astro
  NotificationBell.astro
  PostCard.astro
  PostContent.astro
  PostGridToggle.astro
  ReactionBar.astro
  ReviewForm.astro
  ReviewSection.astro
  ShareBar.astro
  TagCloud.astro
  cards/
  comments/
  grids/
  sidebars/
bookings/
  admin/
  public/
classifieds/
  AttributeFields.astro
  ClassifiedsAdminNav.astro
  ClassifiedsCard.astro
  ClassifiedsFilters.astro
  ClassifiedsForm.astro
  ClassifiedsNotice.astro
  ClassifiedsPagination.astro
content/
  ContentEditor.astro
  RichContent.astro
courses/
  CoursesCard.astro
  CoursesDetail.astro
  admin/
crm/
  admin/
dashboard/
  ErpDashboard.astro
einvoicing/
  admin/
events/
  EventsCard.astro
  EventsDetail.astro
  admin/
formations/
  FormationsCard.astro
  FormationsDetail.astro
  admin/
forms/
  PolywebForm.astro
forums/
  ForumAuthorMeta.astro
  ForumBreadcrumbs.astro
  ForumContent.astro
  ForumEngagement.astro
  ForumFilters.astro
  ForumLocaleFields.astro
  ForumNewTopicForm.astro
  ForumNotice.astro
  ForumPagination.astro
  ForumPoll.astro
  ForumTopicList.astro
logistics/
  admin/
moderation/
  ModerationQueuePage.astro
molecules/
  AdminPagination/
  AdminResourceStats.astro
  DataView/
  ExportButton/
  ModulePermissionGrid/
  PublicPagination.astro
  ScrollRegion/
notifications/
  NotificationsView.astro
  PreferencesView.astro
  UnsubscribeView.astro
organisms/
  AdminBulkBar.astro
  AdminFacets.astro
  AdminFormShell.astro
  AdminResourceList.astro
  AdminResourceShell.astro
  AdminSavedViews.astro
  AdminSidebar/
  AuthLayout/
  AuthSidebar/
  Category/
  CookieConsent/
  Footer/
  Header/
  ModuleAdminShell.astro
  OrgSidebar/
  PlatformAdmin/
  SearchPalette/
  Testimonials/
organizations/
  OrgAdminShell.astro
  OrgCatalogModuleView.astro
  OrgCrudResourceView.astro
  SupervisionBanner.astro
pages/
  AboutPage/
  CmsPage.astro
  ContactPage/
  HomePage/
  LegalPage.astro
  admin/
  auth/
  blog/
  cms/
  exports/
  ops/
  org/
platform/
  EntryView.astro
  FieldInput.astro
  FieldsEditor.astro
portal/
  PortalView.astro
purchasing/
  admin/
refunds/
  RefundPanel.astro
sales/
  SalesCard.astro
  SalesDetail.astro
  admin/
  public/
seo/
  JsonLd.astro
  SEOHead.astro
services/
  AdminServiceForm.astro
  AdminServiceList.astro
  ServicesAdminPage.astro
shop/
  ShopCard.astro
  ShopDetail.astro
  admin/
  public/
subscriptions/
  PublicPlans.astro
  SubscriptionsPortalSection.astro
  admin/
tax/
  TaxCard.astro
  TaxDetail.astro
  admin/
wow/
  AsyncButton.astro
  FallingParticles.astro
  HorizontalScrollCarousel/
  HoverBlurCards.astro
  LogoCloud.astro
  MarqueeContent.astro
  MouseRepelParticles.astro
  RisingParticles.astro
  ScrollReveal.astro
src/styles/
global.css
src/assets/
images/
  avatars/
  brand/
```

### Composants

- **atoms/** — 48 components
- **molecules/** — 7 components
- **organisms/** — 18 components
- **pages/** — 12 components
- **wow/** — 9 components

### Styles et tokens

`global.css` — 87 CSS custom properties

```css
--animate-accordion-down: accordion-down 0.2s ease-out;
--animate-accordion-up: accordion-up 0.2s ease-out;
--color-background: var(--background);
--color-foreground: var(--foreground);
--color-card: var(--card);
--color-card-foreground: var(--card-foreground);
/* ... 81 more */
```

### Tests

- `tests/unit/sanitize.test.ts`
- `tests/unit/section-content-xss.test.ts`
- `tests/unit/section-schemas.test.ts`
- `tests/unit/sections-sanitize.test.ts`
- `tests/unit/seo-meta.test.ts`
- `tests/unit/seo.test.ts`
- `tests/unit/theme-tokens.test.ts`

## Base de données

### Fichiers

```
src/database/
cache.ts
commands/
  _effect.ts
  _migration-sql.ts
  _utils.ts
  db.backfill-customer-links.ts
  db.backfill-variants.ts
  db.backup.ts
  db.baseline.ts
  db.check.ts
  db.clean-media.ts
  db.cleanup-audit.ts
  db.compare.ts
  db.create-admin.ts
  db.generate.ts
  db.infra.ts
  db.migrate.ts
  db.reset.ts
  db.restore.ts
  db.seed-media.ts
  db.seed.ts
  db.sync.ts
  db.wait.ts
  env.check.ts
  search.pagefind.ts
  search.reindex.ts
  storage.push.ts
data/
  00-media.data.ts
  00b-media-files.data.ts
  01-users.data.ts
  01b-user-accounts.data.ts
  02-organizations.data.ts
  02b-organization-members.data.ts
  03-site-settings.data.ts
  04-social-links.data.ts
  05-contact-info.data.ts
  06-opening-hours.data.ts
  07-navigation.data.ts
  07b-navigation-items.data.ts
  08-theme.data.ts
  09-legal-pages.data.ts
  09b-legal-sections.data.ts
  10-consent-settings.data.ts
  100-annecy-order-lines.data.ts
  101-annecy-refunds.data.ts
  102-annecy-order-returns.data.ts
  103-annecy-order-return-lines.data.ts
  104-annecy-contract-withdrawals.data.ts
  105-annecy-subscriptions.data.ts
  106-annecy-export-jobs.data.ts
  107-annecy-import-jobs.data.ts
  108-annecy-carts.data.ts
  109-annecy-cart-lines.data.ts
  11-blog-categories.data.ts
  110-annecy-api-tokens.data.ts
  111-annecy-webhooks.data.ts
  112-annecy-forum-tags.data.ts
  113-annecy-forum-topic-tags.data.ts
  114-annecy-form-submissions.data.ts
  115-annecy-search-synonyms.data.ts
  116-annecy-einvoice-settings.data.ts
  116b-annecy-einvoice-transmissions.data.ts
  116c-annecy-einvoice-status-events.data.ts
  116d-annecy-ereporting-batches.data.ts
  116e-annecy-einvoice-directory.data.ts
  117-annecy-accounting-settings.data.ts
  117b-annecy-fiscal-years.data.ts
  117c-annecy-accounting-periods.data.ts
  117d-annecy-accounting-entries.data.ts
  117e-annecy-accounting-lines.data.ts
  117f-annecy-accounting-od-templates.data.ts
  117g-annecy-vat-declarations.data.ts
  117h-annecy-fec-exports.data.ts
  11b-blog-category-translations.data.ts
  12-blog-tags.data.ts
  12b-blog-tag-translations.data.ts
  13-blog-posts.data.ts
  13b-blog-post-translations.data.ts
  14-blog-post-categories.data.ts
  14b-blog-post-tags.data.ts
  15-blog-post-seo.data.ts
  15b-blog-post-revisions.data.ts
  16-blog-comments.data.ts
  17-blog-reviews.data.ts
  17b-blog-review-helpful.data.ts
  18-blog-reactions.data.ts
  18b-blog-favorites.data.ts
  20-blog-post-links.data.ts
  20b-blog-post-locks.data.ts
  22-blog-subscribers.data.ts
  23-blog-post-galleries.data.ts
  23b-blog-post-gallery-media.data.ts
  24-services.data.ts
  24b-service-translations.data.ts
  25-service-categories.data.ts
  25b-service-category-translations.data.ts
  26-service-tags.data.ts
  26b-service-tag-translations.data.ts
  27-service-category-links.data.ts
  27b-service-tag-links.data.ts
  28-service-media.data.ts
  29-service-availability.data.ts
  30-service-revisions.data.ts
  31-service-locks.data.ts
  32-service-seo.data.ts
  33-service-favorites.data.ts
  34-service-reviews.data.ts
  34b-service-review-helpful.data.ts
  35-service-comments.data.ts
  36-moderation-reports.data.ts
  36b-moderation-actions.data.ts
  37-service-view-stats.data.ts
  38-service-reactions.data.ts
  39-notifications.data.ts
  40-service-attribute-definitions.data.ts
  40b-service-attribute-values.data.ts
  41-deployment-profile.data.ts
  41b-org-governance.data.ts
  41c-org-module-settings.data.ts
  42-annecy-sites.data.ts
  43-annecy-events.data.ts
  43b-annecy-event-translations.data.ts
  44-annecy-bookings-resources.data.ts
  44b-annecy-bookings.data.ts
  45-annecy-forms.data.ts
  46-annecy-products.data.ts
  46b-annecy-product-translations.data.ts
  47-annecy-courses.data.ts
  47b-annecy-course-translations.data.ts
  48-annecy-formations.data.ts
  48b-annecy-formation-translations.data.ts
  49-annecy-crm-companies.data.ts
  49b-annecy-crm-contacts.data.ts
  49c-annecy-crm-opportunities.data.ts
  50-annecy-tax-rates.data.ts
  51-annecy-accounting-accounts.data.ts
  52-annecy-bank-accounts.data.ts
  53-annecy-logistics-warehouses.data.ts
  53b-annecy-logistics-items.data.ts
  54-annecy-purchasing-suppliers.data.ts
  54b-annecy-purchasing-orders.data.ts
  55-annecy-sales-documents.data.ts
  55b-annecy-sales-document-lines.data.ts
  56-annecy-subscription-plans.data.ts
  56b-annecy-subscription-prices.data.ts
  57-annecy-forums.data.ts
  57b-annecy-forum-categories.data.ts
  57c-annecy-forum-topics.data.ts
  58-annecy-classified-categories.data.ts
  58b-annecy-classified-category-translations.data.ts
  58c-annecy-classified-ads.data.ts
  59-annecy-org-teams.data.ts
  59b-annecy-org-team-members.data.ts
  59c-annecy-org-staff-profiles.data.ts
  59d-annecy-org-roles.data.ts
  60-annecy-org-legal-profiles.data.ts
  61-annecy-content-types.data.ts
  62-annecy-content-entries.data.ts
  63-annecy-content-entry-translations.data.ts
  64-annecy-classified-favorites.data.ts
  65-annecy-classified-saved-searches.data.ts
  66-annecy-course-lessons.data.ts
  67-annecy-course-lesson-translations.data.ts
  68-annecy-forum-posts.data.ts
  69-annecy-forum-sanctions.data.ts
  70-annecy-messaging-conversations.data.ts
  71-annecy-messaging-messages.data.ts
  72-annecy-messaging-conversation-states.data.ts
  73-annecy-crm-activities.data.ts
  74-annecy-logistics.data.ts
  75-annecy-logistics-shipment-lines.data.ts
  76-annecy-logistics-inventory-counts.data.ts
  77-annecy-logistics-stock-movements.data.ts
  78-annecy-logistics-inventory-count-lines.data.ts
  79-annecy-purchasing-order-lines.data.ts
  80-annecy-purchasing-supplier-items.data.ts
  81-annecy-purchasing-receipts.data.ts
  82-annecy-purchasing-receipt-lines.data.ts
  83-annecy-purchasing-invoices.data.ts
  84-annecy-purchasing-invoice-lines.data.ts
  85-annecy-purchasing-reorder-rules.data.ts
  86-annecy-purchasing-reorder-suggestions.data.ts
  87-annecy-bank-imports.data.ts
  88-annecy-bank-statements.data.ts
  89-annecy-bank-transactions.data.ts
  90-annecy-bank-reconciliations.data.ts
  91-annecy-bank-reconciliation-lines.data.ts
  92-annecy-bank-ledger-entries.data.ts
  93-annecy-bank-ledger-lines.data.ts
  94-annecy-bank-rules.data.ts
  96-annecy-sales-payments.data.ts
  97-annecy-product-variants.data.ts
  98-annecy-payments.data.ts
  99-annecy-orders.data.ts
  manifest.ts
drizzle.ts
env.ts
infra/
  00-functions.sql
  01-triggers.sql
  02-indexes.sql
  03-constraints.sql
  04-rls.sql
loaders/
  blog-admin-editor.loader.ts
  blog-admin-moderation.loader.ts
  blog-admin.loader.ts
  blog.loader.ts
  consent.loader.ts
  effect.ts
  media.loader.ts
  navigation.loader.ts
  page.loader.ts
  pages-admin.loader.ts
  site.loader.ts
migration-status.ts
migrations/
  0000_baseline.sql
  meta/
    0000_snapshot.json
    _journal.json
schemas/
  api.schema.ts
  audit-log.schema.ts
  auth.schema.ts
  badges.schema.ts
  blog.schema.ts
  consent.schema.ts
  content.schema.ts
  event-outbox.schema.ts
  exchange-rates.schema.ts
  forms.schema.ts
  media.schema.ts
  messaging.schema.ts
  moderation.schema.ts
  navigation.schema.ts
  notifications.schema.ts
  numbering.schema.ts
  page-version.schema.ts
  page.schema.ts
  payments.schema.ts
  plugins.schema.ts
  refunds.schema.ts
  saved-views.schema.ts
  search.schema.ts
  services-engagement.schema.ts
  services.schema.ts
  site-access.schema.ts
  site.schema.ts
  webhooks.schema.ts
schemas.ts
```

### Schémas et tables

**auth.schema.ts**
- `user`: `id`, `name`, `email`, `emailVerified`, `image`, `createdAt`, `updatedAt`, `username`, `displayUsername`, `bio`, `website`, `twitter`, `linkedin`, `role`, `banned`, `banReason`, `banExpires`, `twoFactorEnabled` _(sessions: many, accounts: many, members: many, invitations: many)_
- `session`: `id`, `expiresAt`, `token`, `createdAt`, `updatedAt`, `ipAddress`, `userAgent`, `userId`, `impersonatedBy`, `activeOrganizationId` _(user: one)_
- `account`: `id`, `issuer`, `accountId`, `providerId`, `userId`, `accessToken`, `refreshToken`, `idToken`, `accessTokenExpiresAt`, `refreshTokenExpiresAt`, `scope`, `password`, `createdAt`, `updatedAt` _(user: one)_
- `verification`: `id`, `identifier`, `value`, `expiresAt`, `createdAt`, `updatedAt`
- `organization`: `id`, `name`, `slug`, `logo`, `createdAt`, `updatedAt`, `metadata` _(organizationRoles: many, members: many, invitations: many)_
- `member`: `id`, `organizationId`, `userId`, `role`, `createdAt` _(organization: one, user: one)_
- `invitation`: `id`, `organizationId`, `email`, `role`, `status`, `expiresAt`, `createdAt`, `inviterId` _(organization: one, user: one)_
- `organization_role`: `id`, `organizationId`, `role`, `permission`, `createdAt`, `updatedAt` _(organization: one)_
- `two_factor`: `id`, `secret`, `backupCodes`, `userId`, `verified`, `failedVerificationCount`, `lockedUntil` _(user: one)_
- `passkey`: `id`, `name`, `publicKey`, `userId`, `credentialID`, `counter`, `deviceType`, `backedUp`, `transports`, `createdAt`, `aaguid` _(user: one)_

**audit-log.schema.ts**
- `audit_log`: `id`, `userId`, `action`, `resource`, `resourceId`, `metadata`, `organizationId`, `siteId`, `module`, `outcome`, `ipAddress`, `userAgent`, `createdAt` _(user: one)_

**site.schema.ts**
- `site_settings`: `id`, `organizationId`, `siteId`, `locale`, `siteName`, `siteDescription`, `siteSlogan`, `metaTitle`, `metaDescription`, `logoLight`, `logoDark`, `favicon`, `ogImage`, `headerCtaText`, `headerCtaUrl`, `headerSecondaryText`, `headerSecondaryUrl`, `headerSticky`, `footerCopyrightText`, `footerCopyrightUrl`, `footerSocialHeading`, `footerNavPrimaryHeading`, `footerNavSecondaryHeading`, `footerLegalHeading`, `createdAt`, `updatedAt`
- `social_links`: `id`, `organizationId`, `siteId`, `platform`, `url`, `icon`, `label`, `sortOrder`, `isActive`, `createdAt`, `updatedAt`
- `contact_info`: `id`, `organizationId`, `siteId`, `email`, `phone`, `address`, `city`, `postalCode`, `country`, `mapUrl`, `latitude`, `longitude`, `createdAt`, `updatedAt`
- `opening_hours`: `id`, `organizationId`, `siteId`, `dayOfWeek`, `openTime`, `closeTime`, `hasMiddayBreak`, `morningOpen`, `morningClose`, `afternoonOpen`, `afternoonClose`, `isClosed`, `createdAt`, `updatedAt`
- `theme_settings`: `id`, `organizationId`, `siteId`, `name`, `isActive`, `lightTokens`, `darkTokens`, `primaryColor`, `secondaryColor`, `accentColor`, `backgroundColor`, `foregroundColor`, `mutedColor`, `mutedForegroundColor`, `fontHeading`, `fontBody`, `borderRadius`, `createdAt`, `updatedAt`

**navigation.schema.ts**
- `navigation_menus`: `id`, `organizationId`, `siteId`, `name`, `description`, `isVisible`, `displayLabel`, `showHeading`, `createdAt`, `updatedAt`
- `navigation_items`: `id`, `menuId`, `parentId`, `locale`, `label`, `url`, `icon`, `showIcon`, `sortOrder`, `isActive`, `openInNewTab`, `createdAt`, `updatedAt`

**page.schema.ts**
- `pages`: `id`, `organizationId`, `siteId`, `locale`, `slug`, `title`, `metaTitle`, `metaDescription`, `ogImage`, `canonical`, `robots`, `template`, `isPublished`, `publishedAt`, `scheduledAt`, `scheduledUnpublishAt`, `sortOrder`, `deletedAt`, `updatedBy`, `createdAt`, `updatedAt` _(sections: many)_
- `page_sections`: `id`, `pageId`, `type`, `content`, `sortOrder`, `isVisible`, `createdAt`, `updatedAt`, `updatedBy` _(page: one)_
- `page_locks`: `id`, `pageId`, `userId`, `sessionId`, `lockedAt`, `expiresAt`

**page-version.schema.ts**
- `page_versions`: `id`, `pageId`, `versionNumber`, `snapshot`, `createdBy`, `note`, `createdAt` _(page: one, author: one)_

**media.schema.ts**
- `media_folders`: `id`, `organizationId`, `name`, `parentId`, `sortOrder`, `createdAt`, `updatedAt` _(organization: one, parent: one, children: many, files: many)_
- `media_files`: `id`, `organizationId`, `folderId`, `filename`, `url`, `mimeType`, `size`, `width`, `height`, `variants`, `createdAt`, `updatedAt` _(organization: one, folder: one, alts: many)_
- `media_file_alts`: `id`, `fileId`, `locale`, `alt`, `title` _(file: one)_

**consent.schema.ts**
- `consent_settings`: `id`, `organizationId`, `siteId`, `locale`, `title`, `description`, `acceptAll`, `rejectAll`, `customize`, `savePreferences`, `necessaryLabel`, `necessaryDescription`, `analyticsLabel`, `analyticsDescription`, `marketingLabel`, `marketingDescription`, `privacyPolicyLabel`, `privacyPolicyUrl`, `isActive`, `createdAt`, `updatedAt`

**blog.schema.ts**
- `blog_posts`: `id`, `organizationId`, `authorId`, `slug`, `status`, `featuredImageId`, `viewCount`, `isFeatured`, `isSticky`, `commentStatus`, `allowReviews`, `seoScore`, `publishedAt`, `createdAt`, `updatedAt`, `updatedBy`, `lockedBy`, `lockedAt` _(organization: one, author: one, updatedByUser: one, lockedByUser: one, featuredImage: one, translations: many, categories: many, tags: many, comments: many, revisions: many, galleries: many, reviews: many, favorites: many, reactions: many, seo: many, viewStats: many, links: many, linkedTo: many, locks: one)_
- `blog_post_translations`: `id`, `postId`, `organizationId`, `locale`, `title`, `slug`, `content`, `excerpt`, `metaTitle`, `metaDescription`, `metaKeywords`, `canonicalUrl`, `ogTitle`, `ogDescription`, `ogImageId`, `createdAt`, `updatedAt` _(post: one, ogImage: one)_
- `blog_categories`: `id`, `organizationId`, `parentId`, `slug`, `icon`, `color`, `sortOrder`, `createdAt`, `updatedAt` _(organization: one, parent: one, children: many, translations: many, posts: many)_
- `blog_category_translations`: `id`, `categoryId`, `organizationId`, `locale`, `name`, `slug`, `description`, `metaTitle`, `metaDescription`, `createdAt`, `updatedAt` _(category: one)_
- `blog_tags`: `id`, `organizationId`, `slug`, `color`, `createdAt`, `updatedAt` _(organization: one, translations: many, posts: many)_
- `blog_tag_translations`: `id`, `tagId`, `organizationId`, `locale`, `name`, `slug`, `createdAt`, `updatedAt` _(tag: one)_
- `blog_post_categories`: `postId`, `categoryId` _(post: one, category: one)_
- `blog_post_tags`: `postId`, `tagId` _(post: one, tag: one)_
- `blog_comments`: `id`, `postId`, `authorId`, `parentId`, `guestName`, `guestEmail`, `content`, `status`, `karma`, `ipAddress`, `userAgent`, `isEdited`, `createdAt`, `updatedAt` _(post: one, author: one, parent: one, replies: many)_
- `blog_post_revisions`: `id`, `postId`, `authorId`, `locale`, `title`, `slug`, `content`, `excerpt`, `status`, `revisionNote`, `createdAt` _(post: one, author: one)_
- `blog_post_galleries`: `id`, `postId`, `title`, `description`, `sortOrder`, `createdAt`, `updatedAt` _(post: one, media: many)_
- `blog_post_gallery_media`: `galleryId`, `mediaId`, `altText`, `caption`, `sortOrder` _(gallery: one, file: one)_
- `blog_post_reviews`: `id`, `postId`, `authorId`, `rating`, `title`, `content`, `status`, `isRecommended`, `helpfulCount`, `ipAddress`, `createdAt`, `updatedAt` _(post: one, author: one, helpfulVotes: many)_
- `blog_post_review_helpful`: `reviewId`, `userId`, `isHelpful`, `createdAt` _(review: one, user: one)_
- `blog_post_favorites`: `postId`, `userId`, `createdAt` _(post: one, user: one)_
- `blog_post_reactions`: `postId`, `userId`, `reactionType`, `createdAt`, `updatedAt` _(post: one, user: one)_
- `blog_post_seo`: `id`, `postId`, `locale`, `focusKeyword`, `focusKeywordScore`, `readabilityScore`, `metaRobots`, `metaOgType`, `metaOgLocale`, `metaTwitterCard`, `schemaMarkup`, `createdAt`, `updatedAt` _(post: one)_
- `blog_post_view_stats`: `id`, `postId`, `viewedAt`, `date`, `hour`, `referrer`, `country`, `deviceType`, `sessionId` _(post: one)_
- `blog_post_locks`: `id`, `postId`, `userId`, `sessionId`, `lockedAt`, `expiresAt` _(post: one, user: one)_
- `blog_post_links`: `id`, `sourcePostId`, `targetPostId`, `linkType`, `sortOrder`, `createdAt` _(sourcePost: one, targetPost: one)_
- `blog_subscribers`: `id`, `organizationId`, `email`, `locale`, `token`, `tokenUsedAt`, `confirmationTokenHash`, `confirmationTokenExpiresAt`, `confirmationTokenUsedAt`, `unsubscribeTokenHash`, `unsubscribeTokenUsedAt`, `status`, `confirmedAt`, `unsubscribedAt`, `createdAt`, `updatedAt`

**services.schema.ts**
- `services`: `id`, `organizationId`, `providerId`, `slug`, `status`, `coverImageId`, `priceMinor`, `currency`, `durationMinutes`, `maxParticipants`, `isMobile`, `isFeatured`, `viewCount`, `ratingAverage100`, `ratingCount`, `seoScore`, `publishedAt`, `createdAt`, `updatedAt`, `updatedBy`, `lockedBy`, `lockedAt`
- `service_translations`: `id`, `serviceId`, `organizationId`, `locale`, `title`, `slug`, `excerpt`, `content`, `locationLabel`, `locationAddress`, `metaTitle`, `metaDescription`, `metaKeywords`, `canonicalUrl`, `ogTitle`, `ogDescription`, `ogImageId`, `searchVector`, `createdAt`, `updatedAt`
- `service_categories`: `id`, `organizationId`, `parentId`, `slug`, `icon`, `color`, `sortOrder`, `createdAt`, `updatedAt`
- `service_category_translations`: `id`, `categoryId`, `organizationId`, `locale`, `name`, `slug`, `description`, `metaTitle`, `metaDescription`, `createdAt`, `updatedAt`
- `service_tags`: `id`, `organizationId`, `slug`, `color`, `createdAt`, `updatedAt`
- `service_tag_translations`: `id`, `tagId`, `organizationId`, `locale`, `name`, `slug`, `createdAt`, `updatedAt`
- `service_category_links`: `serviceId`, `categoryId`
- `service_tag_links`: `serviceId`, `tagId`
- `service_media`: `serviceId`, `mediaId`, `kind`, `altText`, `caption`, `sortOrder`
- `service_availability`: `id`, `serviceId`, `dayOfWeek`, `startTime`, `endTime`, `timezone`, `maxParticipants`, `createdAt`
- `service_revisions`: `id`
- `service_locks`: `id`
- `service_seo`: `id`
- `service_favorites`: `serviceId`
- `service_comments`: `id`
- `service_reviews`: `id`
- `service_view_stats`: `id`

**services-engagement.schema.ts**
- `service_reactions`: `serviceId`
- `service_attribute_definitions`: `id`
- `service_attribute_values`: `serviceId`
- `service_review_helpful`: `reviewId`, `userId`, `isHelpful`, `createdAt`

**payments.schema.ts**
- `payments`: `id`, `organizationId`, `reference`, `description`, `provider`, `providerSessionId`, `providerPaymentId`, `status`, `amount`, `currency`, `customerEmail`, `idempotencyKey`, `metadata`, `createdAt`, `updatedAt`, `paidAt`, `failedAt`, `expiresAt`
- `payment_events`: `id`, `provider`, `eventId`, `type`, `paymentId`, `processedAt`
- `payment_settings`: `id`, `organizationId`, `enabled`, `defaultCurrency`, `stripeAccountId`, `statementDescriptor`, `checkoutExpiryMinutes`, `createdAt`, `updatedAt`

**refunds.schema.ts**
- `refunds`: `id`, `organizationId`, `paymentId`, `reference`, `provider`, `providerRefundId`, `status`, `amount`, `currency`, `reason`, `note`, `idempotencyKey`, `requestedBy`, `metadata`, `failureReason`, `createdAt`, `updatedAt`, `succeededAt`, `failedAt`

**exchange-rates.schema.ts**
- `exchange_rates`: `id`, `organizationId`, `baseCurrency`, `quoteCurrency`, `rateDate`, `rate`, `source`, `createdBy`, `createdAt`, `updatedAt`
- `exchange_rate_settings`: `id`, `organizationId`, `baseCurrency`, `lockedAt`, `lastFetchedAt`, `createdAt`, `updatedAt`

**content.schema.ts**
- `sites`: `id`, `slug`, `name`, `domains`, `defaultLocale`, `locales`, `organizationId`, `isDefault`, `settings`, `createdAt`, `updatedAt`
- `content_types`: `id`, `siteId`, `slug`, `name`, `description`, `fields`, `settings`, `createdAt`, `updatedAt`
- `content_entries`: `id`, `siteId`, `typeId`, `slug`, `status`, `sharedData`, `publishedAt`, `authorId`, `version`, `createdAt`, `updatedAt`
- `content_entry_translations`: `id`, `entryId`, `locale`, `title`, `data`, `blocks`, `seo`, `updatedAt`
- `content_entry_revisions`: `id`, `entryId`, `version`, `snapshot`, `message`, `authorId`, `createdAt`

**site-access.schema.ts**
- `site_access`: `id`, `organizationId`, `siteId`, `userId`, `role`, `createdAt`, `createdBy` _(organization: one, site: one, user: one)_

**api.schema.ts**
- `api_tokens`: `id`, `siteId`, `name`, `prefix`, `tokenHash`, `scopes`, `createdBy`, `lastUsedAt`, `expiresAt`, `revokedAt`, `rateLimitPerMinute`, `createdAt`
- `api_rate_windows`: `tokenId`, `windowStart`, `count`
- `api_idempotency_keys`: `tokenId`, `key`, `requestHash`, `status`, `body`, `location`, `createdAt`

**webhooks.schema.ts**
- `webhooks`: `id`, `siteId`, `name`, `url`, `secretEncrypted`, `events`, `active`, `consecutiveFailures`, `disabledReason`, `createdBy`, `createdAt`, `updatedAt`
- `webhook_deliveries`: `id`, `webhookId`, `eventId`, `event`, `payload`, `status`, `attempts`, `nextAttemptAt`, `lockedUntil`, `lastStatusCode`, `lastError`, `responseSnippet`, `durationMs`, `createdAt`, `deliveredAt`

**event-outbox.schema.ts**
- `event_outbox`: `id`, `name`, `organizationId`, `payload`, `occurredAt`, `dispatchedAt`, `lockedUntil`, `attempts`, `lastError`, `status`, `nextAttemptAt`, `deadAt`

**notifications.schema.ts**
- `notifications`: `id`, `userId`, `organizationId`, `module`, `type`, `category`, `actorId`, `resourceType`, `resourceId`, `data`, `title`, `message`, `readAt`, `createdAt`, `dedupeKey`
- `notification_preferences`: `userId`, `category`, `channel`, `enabled`, `updatedAt`
- `email_outbox`: `id`, `dedupeKey`, `userId`, `organizationId`, `toEmail`, `locale`, `template`, `category`, `data`, `attachments`, `status`, `attempts`, `nextAttemptAt`, `lockedUntil`, `lastError`, `sentAt`, `createdAt`

**moderation.schema.ts**
- `moderation_reports`: `id`, `module`, `targetType`, `targetId`, `organizationId`, `reporterId`, `reporterKey`, `reason`, `description`, `status`, `resolvedBy`, `resolvedAt`, `createdAt`, `legacy`
- `moderation_actions`: `id`, `module`, `targetType`, `targetId`, `organizationId`, `actorId`, `action`, `reasonCode`, `note`, `fromStatus`, `toStatus`, `previousValues`, `legacy`, `createdAt`

**forms.schema.ts**
- `forms`: `id`, `siteId`, `slug`, `name`, `description`, `fields`, `settings`, `status`, `createdAt`, `updatedAt`
- `form_submissions`: `id`, `formId`, `data`, `locale`, `ipHash`, `userAgent`, `status`, `createdAt`

**plugins.schema.ts**
- `plugin_states`: `pluginId`, `enabled`, `settings`, `lastError`, `updatedBy`, `updatedAt`

**search.schema.ts**
- `search_documents`: `id`, `siteId`, `kind`, `type`, `entityId`, `locale`, `title`, `excerpt`, `body`, `url`, `publishedAt`, `tsv`, `norm`, `keys`, `facets`, `updatedAt`

**saved-views.schema.ts**
- `admin_saved_views`: `id`, `userId`, `organizationId`, `resource`, `name`, `query`, `createdAt`, `updatedAt`

**numbering.schema.ts**
- `document_sequences`: `id`, `organizationId`, `key`, `period`, `lastValue`, `updatedAt`

**messaging.schema.ts**
- `messaging_preferences`: `userId`, `whoCanMessage`, `updatedAt`
- `messaging_blocks`: `id`, `blockerId`, `blockedId`, `createdAt`
- `messaging_conversations`: `id`, `userLo`, `userHi`, `createdAt`, `lastMessageAt`
- `messaging_conversation_states`: `conversationId`, `userId`, `lastReadAt`, `deletedAt`
- `messaging_messages`: `id`, `conversationId`, `senderId`, `body`, `status`, `organizationId`, `createdAt`

**badges.schema.ts**
- `badge_awards`: `id`, `module`, `scopeId`, `userId`, `badge`, `awardedAt`

### Migrations

> **Règle pré-production (baseline unique)** : tant que Polyweb n’est pas en production, aucune migration incrémentale n’est empilée. Modifiez les schémas Drizzle dans `src/database/schemas/` puis régénérez la baseline unique `0000_baseline.sql` avec `pnpm db:generate`. Les extensions, fonctions, triggers, contraintes et politiques PostgreSQL RLS (`src/database/infra/04-rls.sql`) s’appliquent via `pnpm db:infra`.

- `0000_baseline.sql`

#### Jeu de données de démonstration : Cité d’Annecy (`pnpm db:seed`, idempotent)

Profil de déploiement `hybrid` : **Mairie d’Annecy** (organisation principale : services municipaux, agents et rôles, réservations de salles municipales, événements, formulaires, forum citoyen, petites annonces, CRM, achats, ventes, comptabilité, banque, TVA, logistique, abonnements, formations), complétée par l’Office de Tourisme du Lac d’Annecy, des associations, clubs sportifs, commerces et artisans ancrés dans la géographie réelle d’Annecy (Vieille Ville, Seynod, Cran-Gevrier, Meythet, Pringy, Annecy-le-Vieux) et des espaces personnels en **Mode Solo** (ex. Boulangerie Solitaire de Meythet). Toutes les personnes, entreprises, SIREN (plages de test valides Luhn) et adresses e-mail (`.example.test`) sont 100 % fictives, avec contenus localisés en `fr` / `en` / `es` / `ar`.

### Commandes

| Command |
|---------|
| `pnpm db:check` |
| `pnpm db:compare` |
| `pnpm db:generate` |
| `pnpm db:infra` |
| `pnpm db:migrate` |
| `pnpm db:reset` |
| `pnpm db:seed` |
| `pnpm db:seed-media` |
| `pnpm db:sync` |
| `pnpm db:cleanup-audit` |
| `pnpm db:backfill-variants` |
| `pnpm db:backfill-customer-links` |
| `pnpm db:wait` |
| `pnpm db:baseline` |
| `pnpm db:backup` |
| `pnpm db:restore` |

### Tests

- `tests/integration/db-health.test.ts`
- `tests/unit/cache.test.ts`
- `tests/unit/cli-utils.test.ts`
- `tests/unit/cms-schemas.test.ts`
- `tests/unit/cms-seeds.test.ts`
- `tests/unit/db-env.test.ts`
- `tests/unit/loaders-effect.test.ts`
- `tests/unit/loaders.test.ts`
- `tests/unit/navigation-loader.test.ts`
- `tests/unit/schema-validation.test.ts`
- `tests/unit/search-fts.test.ts`
- `tests/unit/site-loader.test.ts`

## Authentification

### Fichiers

```
src/lib/ (auth)
  audit.ts
  auth-client.ts
  auth-data.ts
  auth-guards.ts
  auth.ts
  permissions.ts
  rate-limit.ts
  sanitize.ts
src/actions/
  admin/
  blog/
  index.ts
  messaging.ts
  moderation.ts
  org/
  services/
src/middleware.ts
```

### Flux d'authentification

- Inscription (username + email + mot de passe)
- Connexion par email
- Vérification d'email
- Réinitialisation de mot de passe
- Suppression de compte (RGPD)
- Impersonation admin

### Rôles et organisations

- **user** — accès standard
- **admin** — accès complet + impersonation
- Organisations : création, invitations, membres, rôles personnalisés

### Architecture Multi-Organisations, Mode Solo, Profils de déploiement & Isolation RLS (Phase 0A)

Polyweb unifie l’administration plateforme et les espaces d’organisation sur un socle unique (`src/core/tenancy/`), sans duplication de logique métier.

#### Profils de déploiement d’instance (`platform_deployment_settings`)
- **`solo`** : instance mono-propriétaire (ex. un artisan ou commerçant indépendant). Masque toute l’interface multi-organisations (sélecteur, membres, rôles, équipes, création d’organisation) tout en donnant accès aux 14 modules métier dans un espace personnel unique.
- **`multi_org`** : instance de collectivité ou place multi-organisations. Les utilisateurs rejoignent des organisations ; un espace personnel n’est créé à l’inscription que si l’option `allowPersonalWorkspaces` est activée.
- **`hybrid`** (défaut) : organisations d’équipe et espaces personnels Solo coexistent sur la même instance.
- **Bascule à chaud** : modifiable depuis la console Super-Admin (`/[lang]/admin/organizations`) ou par variable d’environnement `POLYWEB_DEPLOYMENT_PROFILE`, sans aucune migration de données, avec traçabilité dans `audit_log` (`tenancy.deployment.update`).
- **Options par instance** : `allowSelfServiceOrgCreation`, `allowPersonalWorkspaces`, `requireApprovalForNewOrgs`.

#### Mode Solo (espace personnel)
- **Création automatique et idempotente** : à chaque inscription (si autorisé par le profil), `ensurePersonalWorkspace` crée une organisation à un seul membre (`org_governance.kind = "personal"`, rôle `owner`). Les utilisateurs existants sont backfillés par la migration `0062`.
- **Interface adaptée** : `OrgSidebar` masque Membres, Rôles et Sites, affiche le groupe *Mon espace* et donne accès aux 14 modules métier.
- **Passage en équipe en 1 clic** : depuis *Paramètres* (`POST /api/organizations/[slug]/upgrade-to-team`), l’espace bascule en `kind = "organization"` sans aucune migration de données (toutes les tables portent déjà `organization_id`).

#### Back-office d’organisation : les 14 modules métier + briques plateforme
Accessibles sous `/[lang]/organizations/[slug]/admin/<module>/*`, protégés par `requireOrgPermission` (authentification, suspension, activation du module dans `org_module_settings`, `tenantPermission`) et filtrés dynamiquement dans `OrgSidebar` :
- **Commerce** : `shop` (produits), `orders` (commandes), `returns` (retours RMA), `subscriptions`, `bookings`.
- **Finance & Compta** : `sales` (devis, factures, avoirs, FEC, FX, profil vendeur), `purchasing` (commandes, fournisseurs, factures, réceptions, retours, SEPA, réapprovisionnement, réglages), `banking` (comptes, imports, relevés, rapprochements, règles, grand livre), `accounting` (plan comptable), `tax`.
- **Logistique & CRM** : `logistics` (expéditions, entrepôts, articles, stock, mouvements, inventaires), `crm` (opportunités, contacts, sociétés).
- **Contenu, Formation & Communauté** : `blog`, `services`, `events`, `formations`, `courses`, `media`, `forums`, `classifieds`, `moderation`.
- **Outils & Plateforme** : `exports`, `imports`, `search`, `operations`, `api-tokens`, `webhooks`, `payments` (ouverts aux rôles `orgOwner` et `orgAdmin` sur leur organisation uniquement).
- Les anciennes routes doublons `/[lang]/[organization]/admin/{blog,services}/*` redirigent en **301** vers `/[lang]/organizations/[slug]/admin/*`.

#### Guide par profil utilisateur
- **Utilisateur Solo** : s’inscrit, accède directement à son espace personnel et aux 14 modules sans jargon d’équipe ; peut passer en organisation complète à tout moment.
- **Membre / Employé d’organisation** : ne voit dans `OrgSidebar` que les modules activés pour l’organisation et autorisés par son rôle dynamique (`organization_role` + `site_access`).
- **Propriétaire / Admin d’organisation (`orgOwner` / `orgAdmin`)** : pilote tous les modules activés de son organisation, ses jetons API, webhooks, paiements/remboursements, membres, rôles et sites.
- **Super-Admin global** : dispose de la console multi-organisations (`/[lang]/admin/organizations` et `/[lang]/admin/organizations/[slug]`) avec métriques agrégées, profil de déploiement, statut actif/suspendu, plan, quotas, activation granulaire des modules et **mode supervision** (bandeau visible + audit `tenancy.supervision.{start,access,stop}`).
- **Développeur** : utiliser `tenantScope(table.organizationId, orgId)` (`src/core/tenancy/scope.ts`), `withTenantTransaction(orgId, fn)` (`src/core/tenancy/rls.ts`), `requireOrgPermission` (`src/lib/auth-guards.ts`) et `resolveAdminTenant` (`src/lib/admin/tenant-context.ts`).

#### Isolation en défense en profondeur (D1)
- **Applicatif** : `tenantScope()` + `assertTenantOwnership()` + `tenantPermission()`.
- **PostgreSQL Row-Level Security (`src/database/infra/04-rls.sql`)** : rôle `polyweb_tenant` (`NOBYPASSRLS`), fonctions `app_current_org_id()`, `app_rls_enforced()`, `app_tenant_matches()`, `ENABLE + FORCE ROW LEVEL SECURITY` appliqués automatiquement sur les **129+ tables métier** portant `organization_id`. Les lectures croisées renvoient 0 ligne et les écritures croisées échouent avec le code SQL `42501`.

### Sécurité et audit

- Audit trail automatique sur toutes les actions sensibles
- Rate limiting in-memory
- Sanitization des inputs
- Guards sur les routes protégées
- `middleware.ts` injecte la session auth sur chaque requête

### Tests

- `tests/e2e/auth.spec.ts`
- `tests/e2e/org-backoffice.spec.ts`
- `tests/integration/audit-append-only.test.ts`
- `tests/integration/audit.test.ts`
- `tests/integration/auth-advanced.test.ts`
- `tests/integration/auth-extensions.test.ts`
- `tests/integration/auth-flow.test.ts`
- `tests/integration/auth-org.test.ts`
- `tests/integration/auth-plugins.test.ts`
- `tests/integration/auth.test.ts`
- `tests/integration/middleware.test.ts`
- `tests/integration/site-access-audit.test.ts`
- `tests/integration/tenancy-rls-solo-deployment.test.ts`
- `tests/unit/audit-fallback.test.ts`
- `tests/unit/audit-query.test.ts`
- `tests/unit/audit-retention.test.ts`
- `tests/unit/auth-data-supervision.test.ts`
- `tests/unit/auth-guards.test.ts`
- `tests/unit/auth-providers.test.ts`
- `tests/unit/cms-audit.test.ts`
- `tests/unit/extract-ip.test.ts`
- `tests/unit/mask-utils.test.ts`
- `tests/unit/middleware-timeout.test.ts`
- `tests/unit/permissions-registry.test.ts`
- `tests/unit/permissions.test.ts`
- `tests/unit/phase-0b-tenancy-compliance.test.ts`
- `tests/unit/production-hardening.test.ts`
- `tests/unit/rate-limit.test.ts`
- `tests/unit/tenancy-rls-solo-deployment.test.ts`

## Contenu et CMS

### Fichiers

```
src/core/
accounting/
  chart.ts
  fec.ts
  index.ts
  presets.ts
  reports.ts
  schema.ts
  service.ts
admin/
  confirmation.ts
  filter-contract.ts
  index.ts
  resource-contract.ts
api/
  contract.ts
  cursor.ts
  idempotency.ts
  registry.ts
  table.ts
approvals/
  errors.ts
  index.ts
  policy.ts
  schema.ts
  types.ts
attributes/
  index.ts
  kinds.ts
  schema.ts
  service.ts
  validation.ts
audit/
  index.ts
  query.ts
  retention.ts
badges/
  index.ts
blocks/
  index.ts
  registry.ts
  tiptap-html.ts
bulk/
  i18n.ts
  index.ts
  selection.ts
  ui.ts
cache/
  index.ts
capabilities/
  index.ts
content/
  index.ts
  markdown.ts
  text.ts
content-types/
  fields.ts
crud/
  contract.ts
  engine.ts
  introspect.ts
documents/
  errors.ts
  html.ts
  index.ts
  renderer.ts
einvoice/
  cii.ts
  errors.ts
  extract.ts
  icc.ts
  index.ts
  lifecycle.ts
  model.ts
  parse.ts
  pdfa.ts
  providers/
    chorus-pro.ts
    index.ts
    pdp-generic.ts
    peppol.ts
    ppf-directory.ts
    registry.ts
    sandbox.ts
    types.ts
  ubl.ts
  validate.ts
  vat-exemptions.ts
engagement/
  index.ts
events/
  index.ts
  outbox.ts
exports/
  constants.ts
  core-exports.ts
  csv.ts
  dates.ts
  encoding.ts
  engine.ts
  filters.ts
  format.ts
  i18n.ts
  index.ts
  json.ts
  labels-data.ts
  labels.ts
  legacy-csv.ts
  notifications.ts
  ods.ts
  permissions.ts
  registry.ts
  sanitize.ts
  schema.ts
  server/
    access.ts
    api.ts
    cron.ts
    http.ts
    jobs.ts
    shared.ts
    templates.ts
  settings.ts
  sheet-common.ts
  sheet-read.ts
  table.ts
  token.ts
  types.ts
  xlsx.ts
  zip-read.ts
  zip.ts
filters/
  facets.ts
  i18n.ts
  index.ts
  url-state.ts
fx/
  ecb.ts
  errors.ts
  freeze.ts
  index.ts
  rate.ts
  service.ts
imports/
  server/
    service.ts
  table.ts
index.ts
localization/
  api-tokens-labels.ts
  index.ts
  module-labels.ts
  platform-labels.ts
locks/
  errors.ts
  index.ts
  policy.ts
  service.ts
media/
  index.ts
messaging/
  i18n.ts
  index.ts
  notifications.ts
  service.ts
moderation/
  i18n.ts
  index.ts
  notifications.ts
  registry.ts
  reporter-key.ts
  service.ts
modules/
  bootstrap.ts
  index.ts
  module-contract.ts
  module-registry.ts
money/
  currency.ts
  errors.ts
  index.ts
  money.ts
  rounding.ts
  vat.ts
notifications/
  email-outbox.ts
  email-templates.ts
  i18n.ts
  index.ts
  pages.ts
  registry.ts
  reminders.ts
  service.ts
  subscriber.ts
  unsubscribe-page.ts
  unsubscribe.ts
numbering/
  errors.ts
  format.ts
  index.ts
  service.ts
ops/
  deliverability.ts
  flags.ts
  i18n.ts
  notifications.ts
  schema.ts
  server/
    alerts.ts
    backup.ts
    csp.ts
    deliverability.ts
    guards.ts
    housekeeping.ts
    manage.ts
    media.ts
    privacy.ts
    queues.ts
    settings.ts
  settings.ts
payments/
  errors.ts
  gateway.ts
  index.ts
  mock.ts
  provider.ts
  purposes.ts
  reference.ts
  refund-sink.ts
  service.ts
  stripe.ts
  subscription-sink.ts
  transitions.ts
permissions/
  registry.ts
  site-access.ts
  tenant.ts
plugins/
  contract.ts
  host.ts
presentation/
  index.ts
preview/
  draft-preview.ts
  index.ts
privacy/
  consent.ts
  declarations/
    accounting.ts
    approvals.ts
    core.ts
    exports.ts
    ops.ts
    search.ts
    tenancy.ts
  registry.ts
  server/
    data.ts
public-pagination.ts
reconciliation/
  candidates.ts
  index.ts
  normalize.ts
  registry.ts
  rf.ts
  scoring.ts
  types.ts
refunds/
  admin.ts
  errors.ts
  i18n.ts
  index.ts
  registry.ts
  service.ts
  transitions.ts
revision/
  index.ts
scheduling/
  artifacts.ts
  commands/
    cron.generate.ts
  index.ts
  jobs.ts
  registry.ts
  server/
    run.ts
search/
  contract.ts
  core-searchables.ts
  highlight.ts
  index.ts
  match.ts
  postgres.ts
  query-parse.ts
  registry.ts
  schema.ts
  searchable.ts
  server/
    analytics.ts
    curation.ts
    http.ts
    indexer.ts
    query.ts
    settings.ts
  settings.ts
secrets/
  index.ts
seo/
  index.ts
sepa/
  errors.ts
  iban.ts
  index.ts
  pain001.ts
taxonomy/
  actions.ts
  categories.ts
  index.ts
tenancy/
  api-guard.ts
  business-roles.ts
  cms.ts
  deployment.ts
  i18n-0b.ts
  i18n.ts
  index.ts
  legal.schema.ts
  legal.ts
  modules.ts
  personal.ts
  public-scope.ts
  rls.ts
  schema.ts
  scope.ts
  staff.schema.ts
  staff.ts
  supervision.ts
  withdrawal.schema.ts
  withdrawal.ts
workflow/
  index.ts
xml/
  index.ts
src/modules/
accounting/
  actions/
    index.ts
  api/
    public-api.ts
  capabilities.ts
  client/
    init.ts
  exports.ts
  i18n/
    ar.ts
    en.ts
    es.ts
    format.ts
    fr.ts
    index.ts
  module.ts
  notifications/
    definitions.ts
  permissions/
    index.ts
    statements.ts
  privacy.ts
  schema/
    index.ts
  screenshots.ts
  searchables.ts
  services/
    entry.service.ts
    fec.service.ts
    fiscal-year.service.ts
    imputation.service.ts
    index.ts
    lettrage.service.ts
    reports.service.ts
    supervision.service.ts
    vat.service.ts
api/
  domain/
    openapi.ts
    resources.ts
    tokens.ts
    v1.ts
banking/
  actions/
    index.ts
  api/
    public-api.ts
  capabilities.ts
  client/
    admin.ts
    init.ts
  domain/
    accounts.ts
    constants.ts
    errors.ts
    export.ts
    feeds.ts
    import.ts
    ledger.ts
    parsers/
      camt.ts
      cfonb.ts
      csv.ts
      index.ts
      mt940.ts
      ofx.ts
      qif.ts
      types.ts
      values.ts
    payouts.ts
    rules.ts
    settings.ts
  exports.ts
  i18n/
    ar.ts
    en.ts
    es.ts
    fr.ts
    index.ts
  imports.ts
  module.ts
  notifications/
    definitions.ts
  permissions/
    index.ts
    statements.ts
  privacy.ts
  reconciliation.ts
  schema/
    index.ts
  searchables.ts
  services/
    accounts.service.ts
    context.ts
    cron.service.ts
    feeds.provider.ts
    feeds.service.ts
    import.service.ts
    ledger.service.ts
    matching.service.ts
    notify.service.ts
    payouts.service.ts
    queries.service.ts
    reconcile.service.ts
    rules.service.ts
    settings.service.ts
    shared.ts
  ui/
    format.ts
    tones.ts
blog/
  actions/
    index.ts
  admin/
    index.ts
    resource.ts
  capabilities.ts
  components/
    cards/
      index.ts
    lists/
      index.ts
    single/
      index.ts
    ui/
      index.ts
  domain/
    index.ts
  exports.ts
  i18n/
    index.ts
  index.ts
  loaders/
    index.ts
  locks.ts
  moderation/
    adapters.ts
  module.ts
  notifications/
    definitions.ts
  permissions/
    index.ts
    statements.ts
  privacy.ts
  schema/
    index.ts
  search/
    index.ts
  searchables.ts
  seo/
    index.ts
  taxonomy.ts
  utils/
    index.ts
  validation/
    index.ts
bookings/
  actions/
    bulk.ts
    index.ts
  admin/
    resource.ts
  api/
    public-api.ts
  capabilities.ts
  client/
    forms.ts
    init.ts
    record-actions.ts
    slots.ts
  domain/
    booking.ts
    errors.ts
    guest.ts
    numbering.ts
    resource.ts
    workflow.ts
  exports.ts
  i18n/
    index.ts
    public.ts
  loaders/
    booking-admin.loader.ts
    bookings.loader.ts
    index.ts
  locks.ts
  module.ts
  payments.ts
  permissions/
    index.ts
    statements.ts
  privacy.ts
  public/
    email.ts
    flow.ts
    format.ts
    pages.ts
    paths.ts
  refunds.ts
  schema/
    index.ts
  searchables.ts
  services/
    bookings.service.ts
classifieds/
  actions/
    index.ts
  api/
    public-api.ts
  capabilities.ts
  client/
    init.ts
  domain/
    defaults.ts
    events.ts
    rules.ts
    workflow.ts
  exports.ts
  i18n/
    index.ts
  imports.ts
  loaders/
    index.ts
  moderation/
    adapters.ts
  module.ts
  notifications/
    definitions.ts
  permissions/
    index.ts
    statements.ts
  privacy.ts
  schema/
    index.ts
  search/
    index.ts
  searchables.ts
  seo/
    index.ts
  services/
    access.ts
    ad.service.ts
    audit.ts
    categories.ts
    engagement.ts
    expire.ts
    inquiry.ts
    list.ts
    match.ts
    seed.ts
    settings.ts
  web/
    admin-forms.ts
    forms.ts
    price.ts
content/
  domain/
    content-types.ts
    content.effect.ts
    entries.ts
    preview.ts
    revisions.ts
  module.ts
courses/
  actions/
    bulk.ts
    index.ts
  admin/
    resource.ts
  capabilities.ts
  client/
    init.ts
  domain/
    workflow.ts
  exports.ts
  i18n/
    index.ts
  loaders/
    course-admin.loader.ts
    course.loader.ts
    index.ts
  locks.ts
  module.ts
  permissions/
    index.ts
    statements.ts
  privacy.ts
  schema/
    index.ts
  services/
    course.service.ts
  taxonomy.ts
crm/
  actions/
    bulk.ts
    index.ts
  admin/
    resource.ts
  api/
    public-api.ts
  capabilities.ts
  client/
    forms.ts
    init.ts
    record-actions.ts
  domain/
    activities.ts
    contacts.ts
    errors.ts
    opportunity.ts
    workflow.ts
  exports.ts
  i18n/
    index.ts
  imports.ts
  loaders/
    crm.loader.ts
    index.ts
    opportunity-admin.loader.ts
  locks.ts
  module.ts
  permissions/
    index.ts
    statements.ts
  privacy.ts
  schema/
    index.ts
  searchables.ts
  services/
    crm.service.ts
dashboard/
  admin/
    view.ts
  domain/
    metrics.ts
    period.ts
  i18n/
    index.ts
  services/
    dashboard.service.ts
einvoicing/
  actions/
    index.ts
  api/
    public-api.ts
  capabilities.ts
  client/
    init.ts
  exports.ts
  i18n/
    ar.ts
    en.ts
    es.ts
    fr.ts
    index.ts
  module.ts
  notifications/
    definitions.ts
  permissions/
    index.ts
    statements.ts
  privacy.ts
  schema/
    index.ts
  searchables.ts
  services/
    cron.service.ts
    customer.service.ts
    directory.service.ts
    ereporting.service.ts
    index.ts
    settings.service.ts
    transmission.service.ts
events/
  actions/
    bulk.ts
    index.ts
  admin/
    resource.ts
  capabilities.ts
  client/
    init.ts
  domain/
    workflow.ts
  exports.ts
  i18n/
    index.ts
  loaders/
    event-admin.loader.ts
    event.loader.ts
    index.ts
  locks.ts
  module.ts
  permissions/
    index.ts
    statements.ts
  privacy.ts
  schema/
    index.ts
  services/
    event.service.ts
  taxonomy.ts
exports.ts
formations/
  actions/
    bulk.ts
    index.ts
  admin/
    resource.ts
  capabilities.ts
  client/
    init.ts
  domain/
    workflow.ts
  exports.ts
  i18n/
    index.ts
  loaders/
    formation-admin.loader.ts
    formation.loader.ts
    index.ts
  locks.ts
  module.ts
  permissions/
    index.ts
    statements.ts
  privacy.ts
  schema/
    index.ts
  services/
    formation.service.ts
  taxonomy.ts
forms/
  domain/
    forms.ts
forums/
  actions/
    community.ts
    index.ts
  capabilities.ts
  domain/
    badges.ts
    defaults.ts
    events.ts
    rules.ts
    workflow.ts
  exports.ts
  i18n/
    index.ts
  imports.ts
  loaders/
    community.loader.ts
    index.ts
  locks.ts
  moderation/
    adapters.ts
  module.ts
  notifications/
    definitions.ts
  permissions/
    index.ts
    statements.ts
  privacy.ts
  schema/
    index.ts
  services/
    access.ts
    audit.ts
    community.service.ts
    counters.ts
    forum.service.ts
    reputation.ts
    sanctions.ts
  web/
    admin-forms.ts
    forms.ts
    moderation-link.ts
logistics/
  actions/
    bulk.ts
    index.ts
  admin/
    resource.ts
  api/
    public-api.ts
  capabilities.ts
  client/
    forms.ts
    init.ts
    record-actions.ts
  domain/
    errors.ts
    inventory.ts
    ledger.ts
    numbering.ts
    shipment.ts
    stock.ts
    workflow.ts
  exports.ts
  i18n/
    index.ts
  loaders/
    index.ts
    inventory.loader.ts
    logistics.loader.ts
    shipment-admin.loader.ts
  locks.ts
  module.ts
  permissions/
    index.ts
    statements.ts
  privacy.ts
  schema/
    index.ts
  searchables.ts
  services/
    inventory.service.ts
    logistics.service.ts
    low-stock.ts
messaging/
  moderation/
    adapters.ts
  notifications/
    definitions.ts
  permissions/
    statements.ts
  privacy.ts
moderation.ts
notifications.ts
payments/
  domain/
    payment-service.ts
    providers.ts
    transitions.ts
  index.ts
  module.ts
permissions.ts
portal/
  domain/
    ownership.ts
  i18n/
    index.ts
  public/
    links.ts
    pages.ts
    routes.ts
  services/
    portal.service.ts
privacy.ts
purchasing/
  actions/
    bulk.ts
    index.ts
  admin/
    resource.ts
  capabilities.ts
  client/
    forms.ts
    init.ts
    record-actions.ts
  documents/
    index.ts
    notify.ts
    pdf.ts
    template.ts
  domain/
    errors.ts
    invoice.ts
    landed-costs.ts
    matching.ts
    numbering.ts
    order.ts
    payments.ts
    punchout.ts
    receipt.ts
    reorder.ts
    returns.ts
    settings.ts
    workflow.ts
  exports.ts
  i18n/
    index.ts
  imports.ts
  loaders/
    extended.loader.ts
    index.ts
    order-admin.loader.ts
    purchasing.loader.ts
  locks.ts
  module.ts
  notifications/
    definitions.ts
    po-send-email.ts
  permissions/
    index.ts
    statements.ts
  privacy.ts
  reconciliation.ts
  schema/
    extended.ts
    index.ts
  searchables.ts
  services/
    approvals.service.ts
    email-templates.service.ts
    invoices.service.ts
    ops.service.ts
    purchasing.service.ts
    settings.service.ts
sales/
  actions/
    bulk.ts
    index.ts
  admin/
    resource.ts
  api/
    public-api.ts
  capabilities.ts
  client/
    document-actions.ts
    document-form.ts
    fec-export-form.ts
    fx-rates-form.ts
    init.ts
    seller-profile-form.ts
  documents/
    index.ts
    pdf.ts
    response.ts
    template.ts
  domain/
    credit.ts
    einvoice.ts
    errors.ts
    fec.ts
    lines.ts
    numbering.ts
    payments.ts
    reminders.ts
    seller-profile.ts
    workflow.ts
  exports.ts
  i18n/
    index.ts
    pay.ts
  loaders/
    index.ts
    salesDocument-admin.loader.ts
    salesDocument.loader.ts
    sellerProfile.loader.ts
  locks.ts
  module.ts
  notifications/
    definitions.ts
    invoice-reminder-email.ts
    invoice-reminders.ts
  payments.ts
  permissions/
    index.ts
    statements.ts
  privacy.ts
  public/
    pay-page.ts
  reconciliation.ts
  refunds.ts
  schema/
    index.ts
  searchables.ts
  services/
    balance.ts
    fecExport.service.ts
    salesDocument.service.ts
    sellerProfile.service.ts
search.ts
services/
  actions/
    index.ts
  admin/
    index.ts
    loader.ts
    resource.ts
  capabilities.ts
  components/
    cards/
      ServiceCard.astro
      index.ts
    lists/
      ServiceGrid.astro
      ServicesListingPage.astro
      index.ts
    single/
      ServiceDetail.astro
      ServiceEngagement.astro
      index.ts
    ui/
      ServiceLocaleSwitcher.astro
      ServiceMeta.astro
      index.ts
  domain/
    index.ts
  exports.ts
  i18n/
    engagement.ts
    form.ts
    index.ts
    notifications.ts
    sort.ts
  imports.ts
  index.ts
  loaders/
    index.ts
  locks.ts
  moderation/
    adapters.ts
  module.ts
  notifications/
    definitions.ts
  permissions/
    index.ts
    statements.ts
  privacy.ts
  schema/
    index.ts
  search/
    index.ts
  searchables.ts
  seo/
    index.ts
  taxonomy.ts
  utils/
    index.ts
    urls.ts
  validation/
    index.ts
  workflow.ts
shop/
  actions/
    bulk.ts
    index.ts
  admin/
    orders.ts
    resource.ts
    returns.ts
  api/
    public-api.ts
  capabilities.ts
  client/
    init.ts
  domain/
    cart-token.ts
    checkout.ts
    errors.ts
    orders.ts
    pricing.ts
    returns.ts
    workflow.ts
  exports.ts
  i18n/
    checkout.ts
    index.ts
    orders-admin.ts
    returns.ts
  imports.ts
  loaders/
    index.ts
    product-admin.loader.ts
    product.loader.ts
  locks.ts
  module.ts
  payments.ts
  permissions/
    index.ts
    statements.ts
  privacy.ts
  public/
    flow.ts
    format.ts
    pages.ts
  refunds.ts
  schema/
    index.ts
    orders.ts
    returns.ts
  searchables.ts
  services/
    cart.service.ts
    order-status.ts
    order.service.ts
    product.service.ts
    return.service.ts
  taxonomy.ts
sites/
  domain/
    sites.effect.ts
    sites.ts
subscriptions/
  actions/
    index.ts
  api/
    public-api.ts
  capabilities.ts
  client/
    forms.ts
    init.ts
  domain/
    lifecycle.ts
  exports.ts
  format.ts
  i18n/
    index.ts
  loaders/
    index.ts
  module.ts
  permissions/
    index.ts
    statements.ts
  privacy.ts
  public/
    routes.ts
  register.ts
  schema/
    index.ts
  searchables.ts
  services/
    state.ts
    subscription.service.ts
    webhook.ts
  taxonomy.ts
tax/
  actions/
    bulk.ts
    index.ts
  admin/
    resource.ts
  capabilities.ts
  client/
    init.ts
    rate-form.ts
  domain/
    accounting.ts
    rates.ts
    rules.ts
    workflow.ts
  exports.ts
  i18n/
    index.ts
  imports.ts
  loaders/
    index.ts
    tax-rate-admin.loader.ts
    tax-rate.loader.ts
  locks.ts
  module.ts
  permissions/
    index.ts
    statements.ts
  privacy.ts
  schema/
    index.ts
  searchables.ts
  services/
    tax-rate.service.ts
webhooks/
  domain/
    dispatcher.ts
    http.ts
    signing.ts
    ssrf.ts
    webhooks.ts
  subscribe.ts
src/pages/
404.astro
500.astro
[lang]/
  [organization]/
    admin/
    blog/
    bookings/
    services/
  [slug].astro
  a-propos.astro
  account/
    bookings/
    index.astro
    invoices/
    orders/
    subscriptions/
  admin/
    accounting/
    audit.astro
    banking/
    blog/
    bookings/
    classifieds/
    crm/
    dashboard.astro
    einvoicing/
    exports.astro
    forums/
    imports.astro
    index.astro
    logistics/
    media.astro
    moderation.astro
    navigation.astro
    operations.astro
    orders/
    organizations/
    organizations.astro
    pages.astro
    platform/
    purchasing/
    refunds.ts
    returns/
    roles.astro
    sales/
    search.astro
    services/
    settings/
    site.astro
    stats.astro
    subscriptions/
    tax/
    theme.astro
    users.astro
  auth/
    [slug].astro
  blog/
    [category]/
    author/
    index.astro
    tag/
  bookings/
    [code].astro
    index.astro
    manage/
  c/
    [type]/
  classifieds/
    a/
    c/
    favorites.astro
    index.astro
    mine.astro
    new.astro
    saved-searches.astro
  contact.astro
  courses/
    [slug].astro
    index.astro
  events/
    [slug].astro
    index.astro
  f/
    [slug].astro
  formations/
    [slug].astro
    index.astro
  forums/
    [forum]/
    index.astro
  index.astro
  maintenance.astro
  messages/
    [id].astro
    index.astro
  notifications/
    index.astro
    preferences.astro
    unsubscribe.astro
  o/
    [slug]/
  organizations/
    [slug]/
  pay/
    invoice/
  preview/
    [token].astro
    draft/
  search.astro
  services/
    [slug].astro
    category/
    index.astro
  shop/
    [slug].astro
    cart.astro
    checkout.astro
    index.astro
    order/
  subscriptions/
    checkout.ts
    index.astro
  withdrawal/
    index.astro
api/
  account/
    sessions.ts
  accounting/
    fec/
  admin/
    deployment-profile.ts
    forms/
    organizations/
    search/
  audit-export.ts
  auth/
    [...all].ts
  blog/
    newsletter/
  consent.ts
  contact.ts
  content-export.ts
  content-import.ts
  cron/
    audit-retention.ts
    backup.ts
    banking.ts
    classifieds.ts
    einvoicing.ts
    exports.ts
    fx-rates.ts
    housekeeping.ts
    notifications.ts
    payments-expire.ts
    privacy.ts
    publish.ts
    purchasing.ts
    reminders.ts
    search-reindex.ts
    search.ts
    webhooks.ts
  crud/
    [...path].ts
  csp-report.ts
  einvoicing/
    archive/
    webhook/
  export-data.ts
  exports/
    [id]/
    index.ts
    manage.ts
  forms/
    [slug].ts
  health/
    index.ts
    live.ts
    ready.ts
  imports/
    [id]/
    index.ts
  media.ts
  notifications/
    unsubscribe/
  ops/
    manage.ts
  organizations/
    [slug]/
    audit-export.ts
  payments/
    webhook.ts
  preview.ts
  privacy/
    exports/
  purchasing/
    punchout/
  search/
    click.ts
    suggest.ts
  search.ts
  upload.ts
  v1/
    [resource]/
    content/
    content-types.ts
    exports.ts
    forms/
    index.ts
    openapi.json.ts
    search.ts
  withdrawal/
    confirm.ts
index.astro
robots.txt.ts
rss.xml.ts
sitemap-blog-org.xml.ts
sitemap-cms.xml.ts
sitemap-services-org.xml.ts
theme.css.ts
src/layouts/
BaseLayout.astro
```

Atomic CMS est organisé autour de capacités CMS/plateforme partagées et de modules métier de premier rang. Le socle couvre le contenu localisé, les médias partagés, la taxonomie, le SEO, la recherche, le workflow de publication, les révisions, les verrous, les frontières d'engagement/modération, les notifications, l'audit, le cache et le modèle Admin Resource réutilisable. Le Blog est le premier module éditorial complet ; Services est le deuxième module de validation. Les domaines transactionnels comme la réservation, l'inscription, le stock, le paiement et les commandes restent des cœurs séparés.

### Tests

- `tests/e2e/blog.spec.ts`
- `tests/e2e/cms-admin.spec.ts`
- `tests/e2e/services-lifecycle.spec.ts`
- `tests/e2e/services.spec.ts`
- `tests/integration/blog-actions.test.ts`
- `tests/integration/blog-bulk-core.test.ts`
- `tests/integration/blog-facets.test.ts`
- `tests/integration/blog-internal-link.test.ts`
- `tests/integration/cms-admin.test.ts`
- `tests/integration/consent-cms.test.ts`
- `tests/integration/contact-api.test.ts`
- `tests/integration/legal-cms.test.ts`
- `tests/integration/loaders/blog-loader-effect.test.ts`
- `tests/integration/navigation-cycle.test.ts`
- `tests/integration/services-bulk-core.test.ts`
- `tests/integration/services-facets.test.ts`
- `tests/unit/admin-consent.test.ts`
- `tests/unit/admin-contact.test.ts`
- `tests/unit/admin-helpers.test.ts`
- `tests/unit/admin-hours.test.ts`
- `tests/unit/admin-menus.test.ts`
- `tests/unit/admin-navigation-items.test.ts`
- `tests/unit/admin-pages-theme.test.ts`
- `tests/unit/admin-pages.test.ts`
- `tests/unit/admin-roles.test.ts`
- `tests/unit/admin-sections.test.ts`
- `tests/unit/admin-site-social-contact-hours.test.ts`
- `tests/unit/admin-site.test.ts`
- `tests/unit/admin-social.test.ts`
- `tests/unit/admin-theme.test.ts`
- `tests/unit/admin-versions.test.ts`
- `tests/unit/blog-engagement-actions.test.ts`
- `tests/unit/blog-gallery.test.ts`
- `tests/unit/blog-helpers.test.ts`
- `tests/unit/blog-lifecycle.test.ts`
- `tests/unit/blog-link.test.ts`
- `tests/unit/blog-loader.test.ts`
- `tests/unit/blog-newsletter-routes.test.ts`
- `tests/unit/blog-newsletter-service.test.ts`
- `tests/unit/blog-post-actions.test.ts`
- `tests/unit/blog-profile.test.ts`
- `tests/unit/blog-public-visibility.test.ts`
- `tests/unit/blog-subscription.test.ts`
- `tests/unit/blog-taxonomy-actions.test.ts`
- `tests/unit/blog-validation.test.ts`
- `tests/unit/contact-api.test.ts`
- `tests/unit/content-import-schema.test.ts`
- `tests/unit/content-locking.test.ts`
- `tests/unit/database/services-data-invariants.test.ts`
- `tests/unit/database/services-data-shape.test.ts`
- `tests/unit/media-loader.test.ts`
- `tests/unit/navigation-menus.test.ts`
- `tests/unit/navigation-tree.test.ts`
- `tests/unit/services-contract.test.ts`
- `tests/unit/services-validation.test.ts`
- `tests/unit/services-workflow-restore.test.ts`

## Médias

### Fichiers

```
src/media/
delete.ts
list.ts
types.ts
upload.ts
variants.ts
public/
favicon.ico
favicon.svg
uploads/
  images/
  media/
```

### Upload et traitement

- Upload sécurisé avec validation du type MIME et de la taille
- Traitement des images avec **sharp** (resize, optimisation)
- Stockage dans `public/uploads/`
- Suppression et liste des fichiers uploadés
- Types acceptés (contrôlés par octets magiques, SVG assainis) : `image/jpeg`, `image/png`, `image/webp`, `image/avif`, `image/x-icon`, `image/svg+xml`
- Plafond : 2 Mo par défaut, réglable par organisation jusqu’à 20 Mo (Exploitation → Médias), refus avant mise en mémoire

### Commandes

| Command |
|---------|
| `pnpm db:seed-media` |

### Tests

- `tests/unit/admin-media.test.ts`
- `tests/unit/media-list.test.ts`
- `tests/unit/upload-api.test.ts`
- `tests/unit/upload.test.ts`

## Email et notifications

### Fichiers

```
src/smtp/
commands/
  _utils.ts
  logs.rotate.ts
  smtp.check.ts
env.ts
mailer.ts
providers/
  brevo.ts
  nodemailer.ts
  resend.ts
send.ts
templates/
  blog-newsletter.ts
  contact-form.ts
  delete-account.ts
  i18n.ts
  layout.ts
  organization-invitation.ts
  reset-password.ts
  sign-in-otp.ts
  verify-email.ts
types.ts
logs/ ← email dead-letter queue (JSONL, one file per day)
```

### Fournisseurs

- **Brevo** (`SMTP_PROVIDER=BREVO`)
- **Resend** (`SMTP_PROVIDER=RESEND`)
- **Nodemailer** (`SMTP_PROVIDER=NODEMAILER`) — SMTP standard

Le provider est sélectionné via la variable d'environnement `SMTP_PROVIDER`.

### Modèles

Templates d'email i18n pour : vérification d'email, réinitialisation de mot de passe, invitations organisations.

### Commandes

| Command |
|---------|
| `pnpm smtp:check` |
| `pnpm logs:rotate` |

### Tests

- `tests/unit/contact-form-template.test.ts`
- `tests/unit/purchasing/po-send-email.test.ts`
- `tests/unit/send-email.test.ts`
- `tests/unit/smtp-env.test.ts`
- `tests/unit/smtp-providers.test.ts`
- `tests/unit/smtp-send-effect.test.ts`

## Internationalisation

### Fichiers

```
src/i18n/
ar/
  about.ts
  auth.ts
  common.ts
  contact.ts
  home.ts
auth-extensions.ts
blog/
  ar.ts
  en.ts
  es.ts
  fr.ts
config.ts
en/
  about.ts
  auth.ts
  common.ts
  contact.ts
  home.ts
es/
  about.ts
  auth.ts
  common.ts
  contact.ts
  home.ts
fr/
  about.ts
  auth.ts
  common.ts
  contact.ts
  home.ts
utils.ts
```

### Locales supportées

| Locale | Language | Direction |
|--------|----------|-----------|
| `fr` | Français (default) | LTR |
| `en` | English | LTR |
| `es` | Español | LTR |
| `ar` | العربية | RTL |

### Routage

Toutes les routes sont préfixées par la locale : `/fr/`, `/en/`, `/es/`, `/ar/`. La locale par défaut est `fr`.

### Tests

- `tests/unit/classifieds/i18n.test.ts`
- `tests/unit/cms-i18n.test.ts`
- `tests/unit/forums/i18n.test.ts`
- `tests/unit/i18n-key-completeness.test.ts`
- `tests/unit/i18n-translations.test.ts`
- `tests/unit/i18n-urls.test.ts`
- `tests/unit/i18n-utils.test.ts`
- `tests/unit/notifications-i18n.test.ts`

## CI/CD et qualité

### Fichiers

```
tests/
  a11y/
  e2e/
  fixtures/
  helpers/
  integration/
  unit/
.github/
dependabot.yml
scripts/
  playwright-install.sh
workflows/
  ci.yml
  codeql.yml
  preview.yml
  screenshots.yml
```

### Pipeline CI/CD

Pipeline GitHub Actions sur chaque push/PR vers `main` :

1. **Lint & Type Check** — ESLint + `astro check` + `pnpm audit`
2. **Unit & Integration** — Vitest + coverage (PostgreSQL 16)
3. **E2E** — Playwright (Chromium + Firefox + WebKit)
4. **Accessibilité & Performance** — Pa11y + Lighthouse CI
5. **Build** — artefact de production sur `main`

### Accessibilité et performance

- **Pa11y** — conformité WCAG AAA
- **Lighthouse CI** — performance, accessibilité, bonnes pratiques, SEO

### Galerie de captures d'écran par module

Preuve vivante et bienveillante de l'interface : la [galerie par module](docs/screenshots/README.md) présente, en français, le front public (listes, catégories, fiches, pagination et défilement selon les modules), les fonctions associées (galerie, commentaires et avis du blog, avis des services...) ainsi que le back-office de l'organisation et le Super-Admin. Les images utilisent les données de démonstration de la Cité d'Annecy. Format : PNG optimisé, 1440×900 sur ordinateur et 390×844 pour les vues mobiles.

<details>
<summary>Générer, documenter et maintenir la galerie</summary>

#### Démarrage

Utilisez une base PostgreSQL locale dédiée à la démonstration, jamais une base de production. Installez les dépendances avec `pnpm install`, puis préparez la base et Chromium :

```bash
pnpm db:migrate
pnpm db:infra
pnpm db:seed
pnpm exec playwright install chromium
pnpm qa:report --screenshots
pnpm screenshots:generate
pnpm qa:report --screenshots --module=blog --skip-build
SCREENSHOTS_PORT=4338 pnpm screenshots:generate --out=/tmp/polyweb-gallery --require-complete
pnpm screenshots:generate --base-url=http://localhost:4338 --informational
pnpm exec vitest run tests/unit/scripts/screenshots-gallery.test.ts tests/unit/scripts/new-module.test.ts
```

`pnpm qa:report --screenshots` est le point d'entrée des rapports. Sans cette option, `pnpm qa:report` se contente d'inclure le dernier rapport de captures disponible. La QA complète (`pnpm qa`) ajoute aussi la galerie de façon informative. Le rapport est écrit dans `tests/reports/screenshots-report.txt` et `tests/reports/screenshots-report.json`.

#### Options

- `--module=<id>` : régénère un seul module et conserve les captures des autres.
- `--skip-build` : réutilise le build `dist/` existant ; sinon le générateur construit l'application.
- `--base-url=<url>` : utilise un serveur déjà démarré sur la base de démonstration (ou variable `SCREENSHOTS_BASE_URL`).
- `SCREENSHOTS_PORT` : port du serveur temporaire, 4337 par défaut. Un port occupé est refusé.
- `--out=<dir>` : dossier de sortie, `docs/screenshots` par défaut.
- `--summary=<file>` : écrit un résumé Markdown.
- `--informational` : ne retourne pas d'erreur en cas de problème de génération.
- `--require-complete` : conserve la galerie précédente si une page d'un module établi manque.
- `SCREENSHOTS_DEMO_PASSWORD` : remplace le mot de passe par défaut des comptes du seed de démonstration.

#### Profils

- **Utilisateurs, clients et rédacteurs** : consultez l'index visuel pour découvrir les pages publiques, les sessions connectées et les interactions.
- **Administrateurs d'organisation et Super-Admin** : les sections séparées de chaque module montrent les écrans accessibles à chaque rôle.
- **Développeurs** : ajoutez ou modifiez les entrées de `scripts/screenshots/manifest.ts`. Chaque page définit un identifiant, un libellé, une route, un espace, un profil et, si nécessaire, des clics, survols, attentes ou défilements.
- **Mainteneurs et auditeurs** : `docs/screenshots/index.json` répertorie chaque route, profil, état et fichier ; les différences Git permettent de vérifier les changements visuels.

#### Nouveaux modules

`pnpm module:new <nom>` crée `src/modules/<nom>/screenshots.ts`, avec la liste publique, la pagination, la catégorie si `--taxonomy` est utilisé, la fiche détaillée, le back-office organisation et le Super-Admin. Ce fichier est fusionné automatiquement. Adaptez les routes aux pages réellement enregistrées et retirez `stub: true` une fois le module actif.

#### Vues publiques des organisations

Les listes et fiches de la boutique, des événements, des cours et des formations acceptent `?org=<slug>` pour afficher uniquement les contenus publics d'une organisation, par exemple `/fr/events?org=mairie-annecy`. Sans ce paramètre, elles affichent le contenu global. Une organisation inconnue ou suspendue, ou un module désactivé, renvoie une réponse 404.

Les listes publiques de la boutique, des événements, des cours et des formations affichent 12 éléments par page par défaut. `?page=<n>&perPage=<n>` choisit une page et le nombre d'éléments (48 au maximum), en conservant l'organisation sélectionnée. L'index du blog accepte également `perPage` (100 au maximum). Les abonnements publics acceptent `?org=<slug>`. Le serveur temporaire des captures active le module de paiement facultatif uniquement avec le fournisseur simulé.

#### CI et synchronisation

Le workflow `.github/workflows/screenshots.yml` est uniquement informatif. Il ne s'exécute pas sur les PR brouillon. Sur une PR prête, il publie un artefact `screenshots-gallery` conservé sept jours, avec les mêmes droits de visibilité que le dépôt, et n'écrit rien dans les branches.

Après une CI réussie d'un push sur `main`, un job de capture prépare une base isolée et régénère la galerie. Un job séparé, seul autorisé à écrire, remplace uniquement `docs/screenshots`. Il vérifie la protection et les règles de `main`, abandonne si `main` a avancé et pousse un commit `[skip ci]` sans forcer. Si la branche est protégée, aucune protection n'est contournée : synchronisez alors les images par une PR.

#### Sécurité, performance et dépannage

Utilisez exclusivement des données de démonstration : les captures sont versionnées. Les images sont écrites dans un dossier temporaire puis publiées à la fin ; une interruption conserve la galerie précédente. Les redirections inattendues et les pages en erreur sont signalées comme indisponibles au lieu d'être présentées comme des captures valides. Les illustrations absentes des médias de démonstration sont créées temporairement puis supprimées. Les identifiants de fichiers restent stables pour faciliter la revue.

Si une connexion échoue, vérifiez que le seed est présent et que le serveur utilise la bonne base. Si le port est occupé, choisissez un autre `SCREENSHOTS_PORT`. Pour une page introuvable, consultez le rapport et corrigez la route ou les données de démonstration. Après un ajout de page, relancez la génération, contrôlez les images et commitez `docs/screenshots` avec la fonctionnalité. Générez ce README avec `pnpm readme:generate`.

</details>

### Commandes

| Command |
|---------|
| `pnpm lint` |
| `pnpm lint:fix` |
| `pnpm check` |
| `pnpm screenshots:generate` |
| `pnpm test` |
| `pnpm test:watch` |
| `pnpm test:report` |
| `pnpm test:e2e` |
| `pnpm test:e2e:ui` |
| `pnpm test:e2e:report` |
| `pnpm qa:report` |
| `pnpm a11y:setup` |
| `pnpm a11y:teardown` |
| `pnpm a11y:pa11y` |
| `pnpm a11y:lighthouse` |
| `pnpm a11y:lighthouse:authed` |
| `pnpm a11y:lighthouse:rename` |
| `pnpm a11y:lighthouse:report` |
| `pnpm a11y:lighthouse:report:contrast` |
| `pnpm a11y:report` |
| `pnpm a11y` |
| `pnpm a11y:pa11y-only` |
| `pnpm a11y:lighthouse-only` |
| `pnpm qa` |
| `pnpm qa:offline` |
| `pnpm test:a11y` |
| `pnpm test:visual` |

