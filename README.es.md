# Atomic

[EN](./README.md) | [FR](./README.fr.md) | [AR](./README.ar.md) | [**ES**](./README.es.md)

Aplicación web SSR full-stack — autenticación, organizaciones, CMS, medios, SMTP e i18n en 4 idiomas.

_Este README se genera automáticamente para proporcionar contexto completo a la IA._

## Índice

- [Descripción general](#descripción-general)
- [Primeros pasos](#primeros-pasos)
- [Sistema de diseño](#sistema-de-diseño)
- [Base de datos](#base-de-datos)
- [Autenticación](#autenticación)
- [Contenido y CMS](#contenido-y-cms)
- [Medios](#medios)
- [Email y notificaciones](#email-y-notificaciones)
- [Internacionalización](#internacionalización)
- [CI/CD y calidad](#cicd-y-calidad)

## Descripción general

Aplicación web SSR multilingüe con autenticación completa, gestión de organizaciones, CMS, medios y audit trail.

- ⚡ **Astro 6** (SSR, `@astrojs/node`) — Renderizado del lado del servidor, Tailwind CSS 4, TypeScript
- 🔐 **better-auth** — Email/contraseña, verificación de email, organizaciones, roles, impersonación admin
- 🗄️ **Drizzle ORM** + **PostgreSQL 16** — Migraciones type-safe, loaders, búsqueda de texto completo
- 🎨 **Starwind** — 47+ componentes UI Astro accesibles
- 🌍 **i18n** — fr, en, es, ar (RTL) con rutas localizadas
- 🛒 **Compras** — proveedores, pedidos, aprobaciones, conciliación 3 vías, SEPA, e-facturas, punch-out (véase `docs/purchasing.md`)
- 🏦 **Banca** — importación de extractos (CAMT.053, OFX, MT940, CSV), reglas de emparejamiento, conciliación con punteo, libro de banco que alimenta el FEC, liquidaciones de Stripe, conexiones GoCardless opcionales (véase `docs/banking.md`, `docs/accounting.md`)
- 📤 **Exportaciones e importaciones** — CSV, XLSX, ODS, JSON, NDJSON, ZIP (escritores propios, en flujo), formatos por organización, plantillas, programaciones, descargas firmadas, protección contra inyección de fórmulas, importación de datos de referencia con simulación y deshacer, API v1 (véase `docs/exports.md`, `docs/imports.md`)
- 🔎 **Búsqueda global** — paleta admin Ctrl/Cmd-K y páginas, tolerante a acentos y erratas (PostgreSQL `unaccent` + `pg_trgm`), filtrada por permisos y organización, sinónimos, fijado, analítica; búsqueda pública separada `/{lang}/search` (véase `docs/search.md`)
- 🚦 **Producción y operación** — verificación de variables al arrancar, `/api/health/live` + `/ready`, identificadores de petición, modo mantenimiento e interruptores, crons con bloqueo Postgres y registro `cron_runs`, copias cifradas fuera del servidor, registro RGPD de exportación / borrado, 2FA exigible por organización y duración de sesión limitada, pantallas «Operaciones»; runbooks de incidentes en `docs/runbooks/`, véase `docs/ops.md`, `docs/gdpr.md`. Nuevo aviso de seguridad: `pnpm audit --prod`, actualizar o añadir una entrada acotada en `pnpm.overrides`, documentarla en `docs/security.md` §11 y relanzar `pnpm qa`
- 📋 **CMS** — Páginas, secciones JSON tipadas, navegación, scheduling, versionado, importación/exportación
- 📁 **Medios** — Upload, procesamiento Sharp, organización en carpetas
- 📧 **SMTP** — Brevo / Resend / Nodemailer + cola de mensajes muertos
- 🛡️ **Seguridad** — Audit trail, rate limiting, sanitización de inputs
- ✅ **Testing** — 741 Vitest + 34 escenarios E2E Playwright × 3 navegadores

### Stack tecnológico

| Tecnología | Rol |
|:--|:--|
| **Astro 6** (`@astrojs/node`) | Framework SSR |
| **better-auth** | Auth, organizaciones, sesiones |
| **Drizzle ORM** + **PostgreSQL 16** | Base de datos |
| **Tailwind CSS 4** + **Starwind** | Sistema de diseño (47+ componentes) |
| **Vitest** + **Playwright** | Tests unitarios, integración & E2E |
| **GitHub Actions** | CI/CD |

## Primeros pasos

### Requisitos previos

- **Node.js** >= 26.0.0
- **pnpm** >= 10
- **PostgreSQL** >= 16

### Instalación

```bash
pnpm install
cp .env.example .env
pnpm db:migrate
pnpm dev
```

### Variables de entorno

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

## Sistema de diseño

### Archivos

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

### Componentes

- **atoms/** — 48 components
- **molecules/** — 7 components
- **organisms/** — 18 components
- **pages/** — 12 components
- **wow/** — 9 components

### Estilos y tokens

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

## Base de datos

### Archivos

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

### Esquemas y tablas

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

### Migraciones

> **Regla de preproducción (línea base única)**: hasta la puesta en producción, no apile migraciones incrementales. Edite los esquemas Drizzle en `src/database/schemas/` y regenere la línea base única `0000_baseline.sql` con `pnpm db:generate`. Extensiones, funciones, triggers, restricciones y políticas PostgreSQL RLS (`src/database/infra/04-rls.sql`) se aplican con `pnpm db:infra`.

- `0000_baseline.sql`

#### Semilla de demostración: Ciudad de Annecy (`pnpm db:seed`, idempotente)

Perfil de despliegue `hybrid`: **Mairie d’Annecy** (organización principal con servicios municipales, agentes, reservas de salas, eventos, formularios, foro ciudadano, anuncios y módulos ERP), junto a oficina de turismo, asociaciones, clubes deportivos, comercios y espacios personales en **Modo Solo** (p. ej. panadería independiente en Meythet). Geografía real de Annecy con personas, empresas, SIREN de prueba (Luhn) y correos `.example.test` 100 % ficticios, localizados en `fr` / `en` / `es` / `ar`.

### Comandos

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

## Autenticación

### Archivos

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

### Flujos de autenticación

- Registro (username + email + contraseña)
- Inicio de sesión por email
- Verificación de email
- Restablecimiento de contraseña
- Eliminación de cuenta (RGPD)
- Impersonación de admin

### Roles y organizaciones

- **user** — acceso estándar
- **admin** — acceso completo + impersonación
- Organizaciones: creación, invitaciones, miembros, roles personalizados

### Arquitectura Multi-Organización, Modo Solo, Perfiles de despliegue y RLS PostgreSQL (Fase 0A)

- **Perfiles de instancia (`solo`, `multi_org`, `hybrid`)** configurables en caliente desde la consola Super-Admin (`/[lang]/admin/organizations`) con auditoría y sin migración de datos, más opciones `allowSelfServiceOrgCreation`, `allowPersonalWorkspaces` y `requireApprovalForNewOrgs`.
- **Modo Solo** : espacio personal (`kind = "personal"`) creado automáticamente al registrarse (y backfill en migración `0062`), barra lateral simplificada sin miembros/roles/sitios, y paso a organización de equipo en 1 clic sin migración.
- **14 módulos de negocio + bloques plataforma** disponibles en `/[lang]/organizations/[slug]/admin/*` bajo `requireOrgPermission` y `OrgSidebar` dinámico, con consola Super-Admin (gobernanza, cuotas, módulos por organización y modo supervisión auditado).
- **Aislamiento RLS PostgreSQL (`04-rls.sql`)** : `tenantScope()` + `ENABLE/FORCE ROW LEVEL SECURITY` en las **129+ tablas** con `organization_id` (rol `polyweb_tenant` `NOBYPASSRLS`).

- **Fase 0B** : equipos y personal (`org_teams`, `org_staff_profiles`), 14 roles de negocio sectoriales en 1 clic, perfil legal (`org_legal_profiles`) con generador de paginas legales, CMS aislado por organizacion (`/[lang]/o/[slug]`), 4 menciones B2B 2026 en Factur-X y boton de desistimiento en 1 clic (`/[lang]/withdrawal`, junio 2026).

### Seguridad y auditoría

- Audit trail automático en todas las acciones sensibles
- Rate limiting en memoria
- Sanitización de inputs
- Guards en rutas protegidas
- `middleware.ts` inyecta la sesión auth en cada petición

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

## Contenido y CMS

### Archivos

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

Atomic CMS se organiza en capacidades compartidas de plataforma/CMS y módulos de dominio de primera clase. La base cubre contenido localizado, medios compartidos, taxonomía, SEO, búsqueda, flujo de publicación, revisiones, bloqueos, límites de interacción/moderación, notificaciones, auditoría, caché y el modelo reutilizable de Admin Resource. Blog es el primer módulo editorial completo; Services es el segundo módulo de validación. Los dominios transaccionales como reservas, inscripciones, inventario, pagos y pedidos permanecen como núcleos separados.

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

## Medios

### Archivos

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

### Carga y procesamiento

- Upload seguro con validación de tipo MIME y tamaño
- Procesamiento de imágenes con **sharp**
- Almacenamiento en `public/uploads/`
- Eliminación y listado de archivos subidos
- Tipos aceptados (verificados por bytes mágicos, SVG saneados): `image/jpeg`, `image/png`, `image/webp`, `image/avif`, `image/x-icon`, `image/svg+xml`
- Límite: 2 MB por defecto, configurable por organización hasta 20 MB (Operaciones → Medios), rechazo antes de cargar en memoria

### Comandos

| Command |
|---------|
| `pnpm db:seed-media` |

### Tests

- `tests/unit/admin-media.test.ts`
- `tests/unit/media-list.test.ts`
- `tests/unit/upload-api.test.ts`
- `tests/unit/upload.test.ts`

## Email y notificaciones

### Archivos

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

### Proveedores

- **Brevo** (`SMTP_PROVIDER=BREVO`)
- **Resend** (`SMTP_PROVIDER=RESEND`)
- **Nodemailer** (`SMTP_PROVIDER=NODEMAILER`) — SMTP estándar

Proveedor seleccionado mediante la variable de entorno `SMTP_PROVIDER`.

### Plantillas

Templates de email i18n para: verificación de email, restablecimiento de contraseña, invitaciones de organizaciones.

### Comandos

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

## Internacionalización

### Archivos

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

### Idiomas soportados

| Locale | Language | Direction |
|--------|----------|-----------|
| `fr` | Français (default) | LTR |
| `en` | English | LTR |
| `es` | Español | LTR |
| `ar` | العربية | RTL |

### Enrutamiento

Todas las rutas llevan el prefijo de la locale: `/fr/`, `/en/`, `/es/`, `/ar/`. La locale por defecto es `fr`.

### Tests

- `tests/unit/classifieds/i18n.test.ts`
- `tests/unit/cms-i18n.test.ts`
- `tests/unit/forums/i18n.test.ts`
- `tests/unit/i18n-key-completeness.test.ts`
- `tests/unit/i18n-translations.test.ts`
- `tests/unit/i18n-urls.test.ts`
- `tests/unit/i18n-utils.test.ts`
- `tests/unit/notifications-i18n.test.ts`

## CI/CD y calidad

### Archivos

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

Pipeline de GitHub Actions en cada push/PR hacia `main`:

1. **Lint & Type Check** — ESLint + `astro check` + `pnpm audit`
2. **Unit & Integration** — Vitest + coverage (PostgreSQL 16)
3. **E2E** — Playwright (Chromium + Firefox + WebKit)
4. **Accesibilidad & Performance** — Pa11y + Lighthouse CI
5. **Build**

### Accesibilidad y rendimiento

- **Pa11y** — conformidad WCAG AAA
- **Lighthouse CI** — rendimiento, accesibilidad, buenas prácticas, SEO

### Galería de capturas de pantalla por módulo

Prueba viva y benevolente de la interfaz: la [galería por módulo](docs/screenshots/README.md) muestra, en francés, el front público (listas, categorías, fichas, paginación y desplazamiento según el módulo), las funciones relacionadas (galería, comentarios y reseñas del blog, reseñas de servicios...) así como el back-office de la organización y el Super-Admin. Las imágenes utilizan los datos de demostración de la ciudad de Annecy. Formato: PNG optimizado, 1440×900 en escritorio y 390×844 en móvil.

<details>
<summary>Generar, documentar y mantener la galería</summary>

#### Primeros pasos

Utilice una base PostgreSQL local dedicada a la demostración, nunca una base de producción. Instale las dependencias con `pnpm install` y prepare la base de datos y Chromium:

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

`pnpm qa:report --screenshots` es el punto de entrada desde el script de informes. Sin esta opción, `pnpm qa:report` solo incluye el último informe de capturas disponible. La QA completa también añade la galería de forma informativa. El informe se escribe en `tests/reports/screenshots-report.txt` y `tests/reports/screenshots-report.json`.

#### Opciones

- `--module=<id>`: regenera un solo módulo y conserva las capturas de los demás.
- `--skip-build`: reutiliza la compilación `dist/` existente; de lo contrario, el generador compila la aplicación.
- `--base-url=<url>`: utiliza un servidor ya iniciado con la base de demostración (o la variable `SCREENSHOTS_BASE_URL`).
- `SCREENSHOTS_PORT`: puerto del servidor temporal, 4337 por defecto. Se rechaza un puerto ocupado.
- `--out=<dir>`: carpeta de salida, `docs/screenshots` por defecto.
- `--summary=<file>`: escribe un resumen Markdown.
- `--informational`: no devuelve un error si la generación encuentra un problema.
- `--require-complete`: conserva la galería anterior si falta una página de un módulo establecido.
- `SCREENSHOTS_DEMO_PASSWORD`: sustituye la contraseña predeterminada de las cuentas de demostración.

#### Perfiles

- **Usuarios, clientes y redactores**: consulte el índice visual para descubrir las páginas públicas, las vistas con sesión iniciada y las interacciones.
- **Administradores de organización y Super-Admin**: las secciones separadas de cada módulo muestran las pantallas accesibles para cada rol.
- **Desarrolladores**: añada o modifique entradas en `scripts/screenshots/manifest.ts`. Cada página define un identificador, una etiqueta, una ruta, un espacio, un perfil y, si es necesario, clics, pasos del ratón, esperas o desplazamientos.
- **Responsables de mantenimiento y auditores**: `docs/screenshots/index.json` enumera cada ruta, perfil, estado y archivo; las diferencias de Git permiten auditar los cambios visuales.

#### Nuevos módulos

`pnpm module:new <nombre>` crea `src/modules/<nombre>/screenshots.ts`, con la lista pública, la paginación, la categoría si se usa `--taxonomy`, la ficha detallada, el back-office de la organización y el Super-Admin. Este archivo se fusiona automáticamente. Adapte las rutas a las páginas registradas y elimine `stub: true` cuando el módulo esté activo.

#### Vistas públicas de las organizaciones

Las listas y fichas de la tienda, los eventos, los cursos y las formaciones aceptan `?org=<slug>` para mostrar solo el contenido público de una organización, por ejemplo `/fr/events?org=mairie-annecy`. Sin este parámetro muestran el contenido global. Una organización desconocida o suspendida, o un módulo desactivado, devuelve 404.

Las listas públicas de la tienda, los eventos, los cursos y las formaciones muestran 12 elementos por página de forma predeterminada. `?page=<n>&perPage=<n>` selecciona una página y el número de elementos (hasta 48), conservando la organización seleccionada. El índice del blog también acepta `perPage` (hasta 100). Las suscripciones públicas aceptan `?org=<slug>`. El servidor temporal de capturas activa el módulo opcional de pagos únicamente con el proveedor simulado.

#### CI y sincronización

El workflow `.github/workflows/screenshots.yml` es únicamente informativo. No se ejecuta en las PR en borrador. En una PR lista, publica un artefacto `screenshots-gallery` conservado durante siete días, con la misma visibilidad que el repositorio, y no escribe nada en las ramas.

Tras una CI correcta de un push en `main`, un trabajo de captura prepara una base de datos aislada y regenera la galería. Un trabajo separado, el único con permiso de escritura, reemplaza únicamente `docs/screenshots`. Comprueba la protección y las reglas de `main`, se detiene si `main` ha avanzado y envía un commit `[skip ci]` sin forzar. Si la rama está protegida, no se elude ninguna protección: sincronice las imágenes mediante una PR.

#### Seguridad, rendimiento y resolución de problemas

Utilice exclusivamente datos de demostración: las capturas se versionan. Las imágenes se escriben en una carpeta temporal y se publican al final; una interrupción conserva la galería anterior. Las redirecciones inesperadas y las páginas de error se indican como no disponibles en lugar de presentarse como capturas válidas. Las ilustraciones que faltan en los medios de demostración se crean temporalmente y después se eliminan. Los nombres de archivo permanecen estables para facilitar la revisión.

Si falla el inicio de sesión, compruebe que los datos iniciales existen y que el servidor utiliza la base correcta. Si el puerto está ocupado, elija otro `SCREENSHOTS_PORT`. Para una página no encontrada, consulte el informe y corrija la ruta o los datos de demostración. Después de añadir una página, regenere la galería, compruebe las imágenes y haga commit de `docs/screenshots` junto con la funcionalidad. Genere este README con `pnpm readme:generate`.

</details>

### Comandos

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

