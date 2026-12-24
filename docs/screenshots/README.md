# Galerie des captures d'écran par module

> Preuve vivante et bienveillante de l'interface de polyweb : chaque image montre l'état réel d'une page, sans jugement. Générée par `pnpm screenshots:generate` à partir du manifeste `scripts/screenshots/manifest.ts` (seed Cité d'Annecy, français, bureau 1440×900). Ne pas modifier à la main.

**125 captures** sur 132 pages du manifeste, 7 non disponibles. Index machine : [index.json](./index.json).

## Sommaire

- [Socle : accueil, authentification, site public d'organisation](#core) (core)
- [Authentification et espace personnel](#auth) (auth)
- [Blog](#blog) (blog)
- [Services](#services) (services)
- [Événements](#events) (events)
- [Réservations](#bookings) (bookings)
- [Boutique](#shop) (shop)
- [Cours](#courses) (courses)
- [Formations](#formations) (formations)
- [Formulaires](#forms) (forms)
- [Forums](#forums) (forums)
- [Petites annonces](#classifieds) (classifieds)
- [Contenus (types de contenu)](#content) (content)
- [Recherche](#search) (search)
- [Abonnements](#subscriptions) (subscriptions)
- [Portail client](#portal) (portal)
- [Messagerie](#messaging) (messaging)
- [Notifications](#notifications) (notifications)
- [Vie privée et consentement](#privacy) (privacy)
- [Tableaux de bord](#dashboard) (dashboard)
- [CRM](#crm) (crm)
- [Ventes](#sales) (sales)
- [Achats](#purchasing) (purchasing)
- [Banque](#banking) (banking)
- [Taxes](#tax) (tax)
- [Logistique](#logistics) (logistics)
- [Paiements](#payments) (payments)
- [API publique et jetons](#api) (api)
- [Webhooks](#webhooks) (webhooks)
- [Sites](#sites) (sites)
- [Modération](#moderation) (moderation)
- [Permissions, rôles et équipes](#permissions) (permissions)
- [Exports et imports](#exports) (exports)

## Socle : accueil, authentification, site public d'organisation

<a id="core"></a>

### Front public

#### Accueil

`/fr/` · profil `anonymous`

![Accueil](./core/home.png)

#### Accueil (mobile)

`/fr/` · profil `anonymous`

![Accueil (mobile)](./core/home-mobile.png)

#### À propos

`/fr/a-propos` · profil `anonymous`

![À propos](./core/about.png)

#### Contact

`/fr/contact` · profil `anonymous`

![Contact](./core/contact.png)

#### Site public de la Mairie d'Annecy

`/fr/o/mairie-annecy` · profil `anonymous`

![Site public de la Mairie d'Annecy](./core/org-site.png)

#### Page légale du site de la Mairie

`/fr/o/mairie-annecy/mentions-legales` · profil `anonymous`

![Page légale du site de la Mairie](./core/org-site-legal.png)

#### Site public de la boulangerie (Solo)

`/fr/o/perso-boulangerie-meythet` · profil `anonymous`

![Site public de la boulangerie (Solo)](./core/org-site-bakery.png)

## Authentification et espace personnel

<a id="auth"></a>

### Front public

#### Connexion

`/fr/auth/connexion` · profil `anonymous`

![Connexion](./auth/sign-in.png)

#### Inscription

`/fr/auth/inscription` · profil `anonymous`

![Inscription](./auth/sign-up.png)

#### Mot de passe oublié

`/fr/auth/mot-de-passe-oublie` · profil `anonymous`

![Mot de passe oublié](./auth/forgot-password.png)

#### Tableau de bord utilisateur

`/fr/auth/tableau-de-bord` · profil `member`

![Tableau de bord utilisateur](./auth/dashboard.png)

#### Profil utilisateur

`/fr/auth/profil` · profil `member`

![Profil utilisateur](./auth/profile.png)

#### Mes organisations

`/fr/auth/organisations` · profil `member`

_Page non disponible lors de la génération (redirigé vers /fr/auth/tableau-de-bord)._

## Blog

<a id="blog"></a>

### Front public

#### Liste des articles

`/fr/blog` · profil `anonymous`

![Liste des articles](./blog/index.png)

#### Liste des articles, page 2

`/fr/blog?page=2` · profil `anonymous`

![Liste des articles, page 2](./blog/pagination.png)

#### Catégorie

`/fr/blog/experiences-annecy` · profil `anonymous`

![Catégorie](./blog/category.png)

#### Article (commentaires, avis, réactions)

`/fr/blog/experiences-annecy/week-end-annecy` · profil `anonymous`

![Article (commentaires, avis, réactions)](./blog/detail.png)

#### Article : section commentaires

`/fr/blog/experiences-annecy/week-end-annecy` · profil `anonymous`

![Article : section commentaires](./blog/detail-comments.png)

#### Article vu par un lecteur connecté

`/fr/blog/experiences-annecy/week-end-annecy` · profil `member`

![Article vu par un lecteur connecté](./blog/detail-connected.png)

#### Étiquette

`/fr/blog/tags/lac-annecy` · profil `anonymous`

![Étiquette](./blog/tag.png)

#### Blog de l'organisation

`/fr/mairie-annecy/blog` · profil `anonymous`

![Blog de l'organisation](./blog/org-blog.png)

### Back-office organisation (Mairie d'Annecy)

#### Back-office blog

`/fr/organizations/mairie-annecy/admin/blog` · profil `org-admin`

![Back-office blog](./blog/org-index.png)

#### Nouvel article

`/fr/organizations/mairie-annecy/admin/blog/new` · profil `org-admin`

![Nouvel article](./blog/org-new.png)

### Super-Admin

#### Super-Admin blog

`/fr/admin/blog` · profil `super-admin`

![Super-Admin blog](./blog/admin-index.png)

## Services

<a id="services"></a>

### Front public

#### Liste des services

`/fr/services` · profil `anonymous`

![Liste des services](./services/index.png)

#### Liste des services, page 2

`/fr/services?page=2` · profil `anonymous`

![Liste des services, page 2](./services/pagination.png)

#### Service dans sa catégorie

`/fr/services/category/experiences/visite-privee-lac-annecy` · profil `anonymous`

![Service dans sa catégorie](./services/category-detail.png)

#### Recherche de services

`/fr/services?search=lac` · profil `anonymous`

![Recherche de services](./services/search.png)

#### Fiche service

`/fr/services/category/experiences/visite-privee-lac-annecy` · profil `anonymous`

![Fiche service](./services/detail.png)

### Back-office organisation (Mairie d'Annecy)

#### Back-office services

`/fr/organizations/mairie-annecy/admin/services` · profil `org-admin`

![Back-office services](./services/org-index.png)

### Super-Admin

#### Super-Admin services

`/fr/admin/services` · profil `super-admin`

![Super-Admin services](./services/admin-index.png)

## Événements

<a id="events"></a>

### Front public

#### Agenda

`/fr/events` · profil `anonymous`

![Agenda](./events/index.png)

#### Fiche événement

`/fr/events/fete-citoyenne-du-lac` · profil `anonymous`

_Page non disponible lors de la génération (redirigé vers /fr/events)._

### Back-office organisation (Mairie d'Annecy)

#### Back-office événements

`/fr/organizations/mairie-annecy/admin/events` · profil `org-admin`

![Back-office événements](./events/org-index.png)

## Réservations

<a id="bookings"></a>

### Front public

#### Réservations publiques

`/fr/bookings` · profil `anonymous`

![Réservations publiques](./bookings/index.png)

#### Mes réservations

`/fr/account` · profil `member`

![Mes réservations](./bookings/account.png)

### Back-office organisation (Mairie d'Annecy)

#### Back-office réservations

`/fr/organizations/mairie-annecy/admin/bookings` · profil `org-admin`

![Back-office réservations](./bookings/org-index.png)

#### Nouvelle réservation

`/fr/organizations/mairie-annecy/admin/bookings/new` · profil `org-admin`

![Nouvelle réservation](./bookings/org-new.png)

#### Ressources réservables

`/fr/organizations/mairie-annecy/admin/bookings/resources` · profil `org-admin`

![Ressources réservables](./bookings/org-resources.png)

### Super-Admin

#### Super-Admin réservations

`/fr/admin/bookings` · profil `super-admin`

![Super-Admin réservations](./bookings/admin-index.png)

## Boutique

<a id="shop"></a>

### Front public

#### Boutique

`/fr/shop` · profil `anonymous`

![Boutique](./shop/index.png)

#### Boutique, page 2

`/fr/shop?page=2` · profil `anonymous`

![Boutique, page 2](./shop/pagination.png)

#### Fiche produit

`/fr/shop/pain-campagne-levain-meythet` · profil `anonymous`

_Page non disponible lors de la génération (redirigé vers /fr/shop)._

#### Panier

`/fr/shop/cart` · profil `anonymous`

![Panier](./shop/cart.png)

### Back-office organisation (Mairie d'Annecy)

#### Back-office boutique

`/fr/organizations/mairie-annecy/admin/shop` · profil `org-admin`

![Back-office boutique](./shop/org-index.png)

### Super-Admin

#### Super-Admin commandes

`/fr/admin/orders` · profil `super-admin`

![Super-Admin commandes](./shop/admin-orders.png)

#### Super-Admin retours

`/fr/admin/returns` · profil `super-admin`

![Super-Admin retours](./shop/admin-returns.png)

## Cours

<a id="courses"></a>

### Front public

#### Cours

`/fr/courses` · profil `anonymous`

![Cours](./courses/index.png)

#### Fiche cours

`/fr/courses/initiation-voile-lac-annecy` · profil `anonymous`

_Page non disponible lors de la génération (redirigé vers /fr/courses)._

### Back-office organisation (Mairie d'Annecy)

#### Back-office cours

`/fr/organizations/mairie-annecy/admin/courses` · profil `org-admin`

![Back-office cours](./courses/org-index.png)

## Formations

<a id="formations"></a>

### Front public

#### Formations

`/fr/formations` · profil `anonymous`

![Formations](./formations/index.png)

#### Fiche formation

`/fr/formations/gestes-qui-sauvent-annecy` · profil `anonymous`

_Page non disponible lors de la génération (redirigé vers /fr/formations)._

### Back-office organisation (Mairie d'Annecy)

#### Back-office formations

`/fr/organizations/mairie-annecy/admin/formations` · profil `org-admin`

![Back-office formations](./formations/org-index.png)

## Formulaires

<a id="forms"></a>

### Front public

#### Formulaire public

`/fr/f/reservation-salle-municipale` · profil `anonymous`

![Formulaire public](./forms/detail.png)

#### Formulaire de signalement

`/fr/f/signalement-voirie-proprete` · profil `anonymous`

![Formulaire de signalement](./forms/report.png)

### Super-Admin

#### Super-Admin formulaires

`/fr/admin/platform/forms` · profil `super-admin`

![Super-Admin formulaires](./forms/admin-index.png)

## Forums

<a id="forums"></a>

### Front public

#### Forums

`/fr/forums` · profil `anonymous`

![Forums](./forums/index.png)

#### Forum citoyen

`/fr/forums/forum-citoyen-annecy` · profil `anonymous`

![Forum citoyen](./forums/forum.png)

#### Sujet de forum

`/fr/forums/forum-citoyen-annecy/t/ftop-voie-verte` · profil `anonymous`

![Sujet de forum](./forums/topic.png)

### Back-office organisation (Mairie d'Annecy)

#### Back-office forums

`/fr/organizations/mairie-annecy/admin/forums` · profil `org-admin`

![Back-office forums](./forums/org-index.png)

### Super-Admin

#### Super-Admin forums

`/fr/admin/forums` · profil `super-admin`

![Super-Admin forums](./forums/admin-index.png)

#### Sanctions forum

`/fr/admin/forums/sanctions` · profil `super-admin`

![Sanctions forum](./forums/admin-sanctions.png)

## Petites annonces

<a id="classifieds"></a>

### Front public

#### Petites annonces

`/fr/classifieds` · profil `anonymous`

![Petites annonces](./classifieds/index.png)

#### Petites annonces, page 2

`/fr/classifieds?page=2` · profil `anonymous`

![Petites annonces, page 2](./classifieds/pagination.png)

#### Catégorie d'annonces

`/fr/classifieds/c/velos-mobilite` · profil `anonymous`

![Catégorie d'annonces](./classifieds/category.png)

#### Fiche annonce

`/fr/classifieds/a/velo-ville-piste-cyclable-seynod` · profil `anonymous`

![Fiche annonce](./classifieds/detail.png)

#### Mes annonces

`/fr/classifieds/mine` · profil `member`

![Mes annonces](./classifieds/mine.png)

#### Annonces favorites

`/fr/classifieds/favorites` · profil `member`

![Annonces favorites](./classifieds/favorites.png)

### Back-office organisation (Mairie d'Annecy)

#### Back-office annonces

`/fr/organizations/mairie-annecy/admin/classifieds` · profil `org-admin`

![Back-office annonces](./classifieds/org-index.png)

### Super-Admin

#### Super-Admin annonces

`/fr/admin/classifieds` · profil `super-admin`

![Super-Admin annonces](./classifieds/admin-index.png)

## Contenus (types de contenu)

<a id="content"></a>

### Back-office organisation (Mairie d'Annecy)

#### Back-office CMS

`/fr/organizations/mairie-annecy/admin/cms` · profil `org-admin`

![Back-office CMS](./content/org-cms.png)

### Super-Admin

#### Super-Admin contenus

`/fr/admin/platform/content` · profil `super-admin`

![Super-Admin contenus](./content/admin-index.png)

#### Types de contenu

`/fr/admin/platform/content-types` · profil `super-admin`

![Types de contenu](./content/admin-types.png)

## Recherche

<a id="search"></a>

### Front public

#### Recherche

`/fr/search?q=annecy` · profil `anonymous`

![Recherche](./search/index.png)

### Back-office organisation (Mairie d'Annecy)

#### Recherche du back-office organisation

`/fr/organizations/mairie-annecy/search` · profil `org-admin`

![Recherche du back-office organisation](./search/org-index.png)

### Super-Admin

#### Super-Admin recherche

`/fr/admin/search` · profil `super-admin`

![Super-Admin recherche](./search/admin-index.png)

## Abonnements

<a id="subscriptions"></a>

### Front public

#### Formules d'abonnement

`/fr/subscriptions` · profil `anonymous`

![Formules d'abonnement](./subscriptions/index.png)

### Back-office organisation (Mairie d'Annecy)

#### Back-office abonnements

`/fr/organizations/mairie-annecy/admin/subscriptions` · profil `org-admin`

![Back-office abonnements](./subscriptions/org-index.png)

### Super-Admin

#### Super-Admin abonnements

`/fr/admin/subscriptions` · profil `super-admin`

![Super-Admin abonnements](./subscriptions/admin-index.png)

## Portail client

<a id="portal"></a>

### Front public

#### Espace client

`/fr/account` · profil `member`

![Espace client](./portal/account.png)

## Messagerie

<a id="messaging"></a>

### Front public

#### Messagerie

`/fr/messages` · profil `member`

![Messagerie](./messaging/index.png)

## Notifications

<a id="notifications"></a>

### Front public

#### Notifications

`/fr/notifications` · profil `member`

![Notifications](./notifications/index.png)

#### Préférences de notification

`/fr/notifications/preferences` · profil `member`

![Préférences de notification](./notifications/preferences.png)

## Vie privée et consentement

<a id="privacy"></a>

### Front public

#### Rétractation

`/fr/withdrawal` · profil `anonymous`

![Rétractation](./privacy/withdrawal.png)

#### Profil et données personnelles

`/fr/auth/profil` · profil `member`

![Profil et données personnelles](./privacy/profile.png)

## Tableaux de bord

<a id="dashboard"></a>

### Back-office organisation (Mairie d'Annecy)

#### Tableau de bord organisation

`/fr/organizations/mairie-annecy` · profil `org-admin`

_Page non disponible lors de la génération (redirigé vers /fr/organizations/mairie-annecy/members)._

### Super-Admin

#### Super-Admin tableau de bord

`/fr/admin/dashboard` · profil `super-admin`

![Super-Admin tableau de bord](./dashboard/admin-index.png)

#### Super-Admin accueil

`/fr/admin` · profil `super-admin`

_Page non disponible lors de la génération (redirigé vers /fr/admin/stats)._

#### Super-Admin statistiques

`/fr/admin/stats` · profil `super-admin`

![Super-Admin statistiques](./dashboard/admin-stats.png)

## CRM

<a id="crm"></a>

### Back-office organisation (Mairie d'Annecy)

#### Back-office CRM

`/fr/organizations/mairie-annecy/admin/crm` · profil `org-admin`

![Back-office CRM](./crm/org-index.png)

#### Contacts CRM

`/fr/organizations/mairie-annecy/admin/crm/contacts` · profil `org-admin`

![Contacts CRM](./crm/org-contacts.png)

#### Entreprises CRM

`/fr/organizations/mairie-annecy/admin/crm/companies` · profil `org-admin`

![Entreprises CRM](./crm/org-companies.png)

### Super-Admin

#### Super-Admin CRM

`/fr/admin/crm` · profil `super-admin`

![Super-Admin CRM](./crm/admin-index.png)

## Ventes

<a id="sales"></a>

### Back-office organisation (Mairie d'Annecy)

#### Back-office ventes

`/fr/organizations/mairie-annecy/admin/sales` · profil `org-admin`

![Back-office ventes](./sales/org-index.png)

#### Nouveau document de vente

`/fr/organizations/mairie-annecy/admin/sales/new` · profil `org-admin`

![Nouveau document de vente](./sales/org-new.png)

### Super-Admin

#### Super-Admin ventes

`/fr/admin/sales` · profil `super-admin`

![Super-Admin ventes](./sales/admin-index.png)

#### Export FEC

`/fr/admin/sales/fec` · profil `super-admin`

![Export FEC](./sales/admin-fec.png)

## Achats

<a id="purchasing"></a>

### Back-office organisation (Mairie d'Annecy)

#### Back-office achats

`/fr/organizations/mairie-annecy/admin/purchasing` · profil `org-admin`

![Back-office achats](./purchasing/org-index.png)

#### Fournisseurs

`/fr/organizations/mairie-annecy/admin/purchasing/suppliers` · profil `org-admin`

![Fournisseurs](./purchasing/org-suppliers.png)

#### Factures fournisseurs

`/fr/organizations/mairie-annecy/admin/purchasing/invoices` · profil `org-admin`

![Factures fournisseurs](./purchasing/org-invoices.png)

### Super-Admin

#### Super-Admin achats

`/fr/admin/purchasing` · profil `super-admin`

![Super-Admin achats](./purchasing/admin-index.png)

## Banque

<a id="banking"></a>

### Back-office organisation (Mairie d'Annecy)

#### Back-office banque

`/fr/organizations/mairie-annecy/admin/banking` · profil `org-admin`

![Back-office banque](./banking/org-index.png)

#### Comptes bancaires

`/fr/organizations/mairie-annecy/admin/banking/accounts` · profil `org-admin`

![Comptes bancaires](./banking/org-accounts.png)

### Super-Admin

#### Super-Admin banque

`/fr/admin/banking` · profil `super-admin`

![Super-Admin banque](./banking/admin-index.png)

## Taxes

<a id="tax"></a>

### Back-office organisation (Mairie d'Annecy)

#### Back-office taxes

`/fr/organizations/mairie-annecy/admin/tax` · profil `org-admin`

![Back-office taxes](./tax/org-index.png)

### Super-Admin

#### Super-Admin taxes

`/fr/admin/tax` · profil `super-admin`

![Super-Admin taxes](./tax/admin-index.png)

## Logistique

<a id="logistics"></a>

### Back-office organisation (Mairie d'Annecy)

#### Back-office logistique

`/fr/organizations/mairie-annecy/admin/logistics` · profil `org-admin`

![Back-office logistique](./logistics/org-index.png)

#### Stock

`/fr/organizations/mairie-annecy/admin/logistics/stock` · profil `org-admin`

![Stock](./logistics/org-stock.png)

#### Articles

`/fr/organizations/mairie-annecy/admin/logistics/items` · profil `org-admin`

![Articles](./logistics/org-items.png)

### Super-Admin

#### Super-Admin logistique

`/fr/admin/logistics` · profil `super-admin`

![Super-Admin logistique](./logistics/admin-index.png)

## Paiements

<a id="payments"></a>

### Back-office organisation (Mairie d'Annecy)

#### Back-office paiements

`/fr/organizations/mairie-annecy/admin/payments` · profil `org-admin`

![Back-office paiements](./payments/org-index.png)

## API publique et jetons

<a id="api"></a>

### Back-office organisation (Mairie d'Annecy)

#### Jetons API

`/fr/organizations/mairie-annecy/admin/api-tokens` · profil `org-admin`

![Jetons API](./api/org-tokens.png)

### Super-Admin

#### Super-Admin jetons API

`/fr/admin/platform/api-tokens` · profil `super-admin`

![Super-Admin jetons API](./api/admin-tokens.png)

## Webhooks

<a id="webhooks"></a>

### Back-office organisation (Mairie d'Annecy)

#### Back-office webhooks

`/fr/organizations/mairie-annecy/admin/webhooks` · profil `org-admin`

![Back-office webhooks](./webhooks/org-index.png)

### Super-Admin

#### Super-Admin webhooks

`/fr/admin/platform/webhooks` · profil `super-admin`

![Super-Admin webhooks](./webhooks/admin-index.png)

## Sites

<a id="sites"></a>

### Back-office organisation (Mairie d'Annecy)

#### Sites de l'organisation

`/fr/organizations/mairie-annecy/sites` · profil `org-admin`

![Sites de l'organisation](./sites/org-index.png)

### Super-Admin

#### Super-Admin sites

`/fr/admin/platform/sites` · profil `super-admin`

![Super-Admin sites](./sites/admin-index.png)

#### Super-Admin site

`/fr/admin/site` · profil `super-admin`

![Super-Admin site](./sites/admin-site.png)

## Modération

<a id="moderation"></a>

### Back-office organisation (Mairie d'Annecy)

#### Modération organisation

`/fr/organizations/mairie-annecy/moderation` · profil `org-admin`

![Modération organisation](./moderation/org-index.png)

### Super-Admin

#### Super-Admin modération

`/fr/admin/moderation` · profil `super-admin`

![Super-Admin modération](./moderation/admin-index.png)

## Permissions, rôles et équipes

<a id="permissions"></a>

### Back-office organisation (Mairie d'Annecy)

#### Rôles organisation

`/fr/organizations/mairie-annecy/roles` · profil `org-admin`

![Rôles organisation](./permissions/org-roles.png)

#### Membres organisation

`/fr/organizations/mairie-annecy/members` · profil `org-admin`

![Membres organisation](./permissions/org-members.png)

#### Équipes

`/fr/organizations/mairie-annecy/admin/teams` · profil `org-admin`

![Équipes](./permissions/org-teams.png)

#### Personnel

`/fr/organizations/mairie-annecy/admin/staff` · profil `org-admin`

![Personnel](./permissions/org-staff.png)

### Super-Admin

#### Super-Admin rôles

`/fr/admin/roles` · profil `super-admin`

![Super-Admin rôles](./permissions/admin-roles.png)

#### Super-Admin utilisateurs

`/fr/admin/users` · profil `super-admin`

![Super-Admin utilisateurs](./permissions/admin-users.png)

#### Super-Admin organisations

`/fr/admin/organizations` · profil `super-admin`

![Super-Admin organisations](./permissions/admin-organizations.png)

#### Super-Admin gouvernance Mairie d'Annecy

`/fr/admin/organizations/mairie-annecy` · profil `super-admin`

![Super-Admin gouvernance Mairie d'Annecy](./permissions/admin-organization.png)

## Exports et imports

<a id="exports"></a>

### Back-office organisation (Mairie d'Annecy)

#### Exports organisation

`/fr/organizations/mairie-annecy/exports` · profil `org-admin`

![Exports organisation](./exports/org-exports.png)

#### Imports organisation

`/fr/organizations/mairie-annecy/imports` · profil `org-admin`

![Imports organisation](./exports/org-imports.png)

### Super-Admin

#### Super-Admin exports

`/fr/admin/exports` · profil `super-admin`

![Super-Admin exports](./exports/admin-exports.png)

#### Super-Admin imports

`/fr/admin/imports` · profil `super-admin`

![Super-Admin imports](./exports/admin-imports.png)

