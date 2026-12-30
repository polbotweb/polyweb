/**
 * Manifeste déclaratif de la galerie de captures d'écran par module (docs/screenshots).
 *
 * Chaque module déclare ses pages : route, espace (front public, back-office
 * d'organisation, Super-Admin), profil d'authentification, libellé et interactions
 * optionnelles. Les nouveaux modules créés par `pnpm module:new` reçoivent un
 * fichier `src/modules/<module>/screenshots.ts` (ébauche) fusionné automatiquement.
 */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export type ScreenshotArea = 'front' | 'org-admin' | 'super-admin';
export type ScreenshotProfile = 'anonymous' | 'member' | 'org-admin' | 'super-admin';

export type ScreenshotInteraction =
  | { readonly kind: 'click'; readonly selector: string }
  | { readonly kind: 'scroll'; readonly selector?: string }
  | { readonly kind: 'hover'; readonly selector: string }
  | { readonly kind: 'waitFor'; readonly selector: string };

export interface ScreenshotPage {
  /** Identifiant de fichier : docs/screenshots/<module>/<id>.png (kebab-case). */
  readonly id: string;
  readonly label: string;
  readonly route: string;
  readonly area: ScreenshotArea;
  readonly profile: ScreenshotProfile;
  readonly interactions?: readonly ScreenshotInteraction[];
  readonly fullPage?: boolean;
  readonly mobile?: boolean;
  /** Sélecteurs supplémentaires masqués (données volatiles). */
  readonly hide?: readonly string[];
}

export interface ScreenshotModule {
  readonly module: string;
  readonly label: string;
  readonly pages: readonly ScreenshotPage[];
  readonly stub?: boolean;
}

export const SCREENSHOT_ORG = 'mairie-annecy';
const ORG = `/fr/organizations/${SCREENSHOT_ORG}`;
const OA = `${ORG}/admin`;

const front = (id: string, label: string, route: string, extra: Partial<ScreenshotPage> = {}): ScreenshotPage =>
  ({ id, label, route, area: 'front', profile: 'anonymous', ...extra });
const member = (id: string, label: string, route: string, extra: Partial<ScreenshotPage> = {}): ScreenshotPage =>
  ({ id, label, route, area: 'front', profile: 'member', ...extra });
const org = (id: string, label: string, path: string, extra: Partial<ScreenshotPage> = {}): ScreenshotPage =>
  ({ id: `org-${id}`, label, route: path.startsWith('/') ? path : `${OA}${path ? `/${path}` : ''}`, area: 'org-admin', profile: 'org-admin', ...extra });
const orgRoot = (id: string, label: string, path: string): ScreenshotPage =>
  ({ id: `org-${id}`, label, route: `${ORG}/${path}`, area: 'org-admin', profile: 'org-admin' });
const admin = (id: string, label: string, path: string, extra: Partial<ScreenshotPage> = {}): ScreenshotPage =>
  ({ id: `admin-${id}`, label, route: path.startsWith('/') ? path : `/fr/admin${path ? `/${path}` : ''}`, area: 'super-admin', profile: 'super-admin', ...extra });

export const screenshotManifest: readonly ScreenshotModule[] = [
  {
    module: 'core', label: 'Socle : accueil, authentification, site public d\'organisation',
    pages: [
      front('home', 'Accueil', '/fr/'),
      front('home-mobile', 'Accueil (mobile)', '/fr/', { mobile: true }),
      front('about', 'À propos', '/fr/a-propos'),
      front('contact', 'Contact', '/fr/contact'),
      front('org-site', 'Site public de la Mairie d\'Annecy', '/fr/o/mairie-annecy'),
      front('org-site-legal', 'Page légale du site de la Mairie', '/fr/o/mairie-annecy/mentions-legales'),
      front('org-site-bakery', 'Site public de la boulangerie (Solo)', '/fr/o/perso-boulangerie-meythet'),
    ],
  },
  {
    module: 'auth', label: 'Authentification et espace personnel',
    pages: [
      front('sign-in', 'Connexion', '/fr/auth/connexion'),
      front('sign-up', 'Inscription', '/fr/auth/inscription'),
      front('forgot-password', 'Mot de passe oublié', '/fr/auth/mot-de-passe-oublie'),
      member('dashboard', 'Tableau de bord utilisateur', '/fr/auth/tableau-de-bord'),
      member('profile', 'Profil utilisateur', '/fr/auth/profil'),
    ],
  },
  {
    module: 'blog', label: 'Blog',
    pages: [
      front('index', 'Liste des articles', '/fr/blog'),
      front('pagination', 'Liste des articles, page 2', '/fr/blog?page=2'),
      front('category', 'Catégorie', '/fr/blog/experiences-annecy'),
      front('detail', 'Article (commentaires, avis, réactions)', '/fr/blog/experiences-annecy/week-end-annecy', { fullPage: false }),
      front('detail-comments', 'Article : section commentaires', '/fr/blog/experiences-annecy/week-end-annecy', { interactions: [{ kind: 'scroll', selector: '#comments, [data-comments], [id*="comment"]' }] }),
      member('detail-connected', 'Article vu par un lecteur connecté', '/fr/blog/experiences-annecy/week-end-annecy', { fullPage: false }),
      front('tag', 'Étiquette', '/fr/blog/tags/lac-annecy'),
      front('org-blog', 'Blog de l\'organisation', '/fr/mairie-annecy/blog'),
      org('index', 'Back-office blog', 'blog'),
      org('new', 'Nouvel article', 'blog/new'),
      admin('index', 'Super-Admin blog', 'blog'),
    ],
  },
  {
    module: 'services', label: 'Services',
    pages: [
      front('index', 'Liste des services', '/fr/services'),
      front('pagination', 'Liste des services, page 2', '/fr/services?page=2'),
      front('category-detail', 'Service dans sa catégorie', '/fr/services/category/experiences/visite-privee-lac-annecy', { fullPage: false }),
      front('search', 'Recherche de services', '/fr/services?search=lac'),
      front('detail', 'Fiche service', '/fr/services/category/experiences/visite-privee-lac-annecy', { fullPage: false }),
      org('index', 'Back-office services', 'services'),
      admin('index', 'Super-Admin services', 'services'),
    ],
  },
  {
    module: 'events', label: 'Événements',
    pages: [
      front('index', 'Agenda', '/fr/events'),
      front('detail', 'Fiche événement', '/fr/events/fete-citoyenne-du-lac', { fullPage: false }),
      org('index', 'Back-office événements', 'events'),
    ],
  },
  {
    module: 'bookings', label: 'Réservations',
    pages: [
      front('index', 'Réservations publiques', '/fr/bookings'),
      member('account', 'Mes réservations', '/fr/account'),
      org('index', 'Back-office réservations', 'bookings'),
      org('new', 'Nouvelle réservation', 'bookings/new'),
      org('resources', 'Ressources réservables', 'bookings/resources'),
      admin('index', 'Super-Admin réservations', 'bookings'),
    ],
  },
  {
    module: 'shop', label: 'Boutique',
    pages: [
      front('index', 'Boutique', '/fr/shop'),
      front('pagination', 'Boutique, page 2', '/fr/shop?page=2'),
      front('detail', 'Fiche produit', '/fr/shop/pain-campagne-levain-meythet', { fullPage: false }),
      front('cart', 'Panier', '/fr/shop/cart'),
      org('index', 'Back-office boutique', 'shop'),
      admin('orders', 'Super-Admin commandes', 'orders'),
      admin('returns', 'Super-Admin retours', 'returns'),
    ],
  },
  {
    module: 'courses', label: 'Cours',
    pages: [
      front('index', 'Cours', '/fr/courses'),
      front('detail', 'Fiche cours', '/fr/courses/initiation-voile-lac-annecy', { fullPage: false }),
      org('index', 'Back-office cours', 'courses'),
    ],
  },
  {
    module: 'formations', label: 'Formations',
    pages: [
      front('index', 'Formations', '/fr/formations'),
      front('detail', 'Fiche formation', '/fr/formations/gestes-qui-sauvent-annecy', { fullPage: false }),
      org('index', 'Back-office formations', 'formations'),
    ],
  },
  {
    module: 'forms', label: 'Formulaires',
    pages: [
      front('detail', 'Formulaire public', '/fr/f/reservation-salle-municipale'),
      front('report', 'Formulaire de signalement', '/fr/f/signalement-voirie-proprete'),
      admin('index', 'Super-Admin formulaires', 'platform/forms'),
    ],
  },
  {
    module: 'forums', label: 'Forums',
    pages: [
      front('index', 'Forums', '/fr/forums'),
      front('forum', 'Forum citoyen', '/fr/forums/forum-citoyen-annecy'),
      front('topic', 'Sujet de forum', '/fr/forums/forum-citoyen-annecy/t/ftop-voie-verte', { fullPage: false }),
      org('index', 'Back-office forums', 'forums'),
      admin('index', 'Super-Admin forums', 'forums'),
      admin('sanctions', 'Sanctions forum', 'forums/sanctions'),
    ],
  },
  {
    module: 'classifieds', label: 'Petites annonces',
    pages: [
      front('index', 'Petites annonces', '/fr/classifieds'),
      front('pagination', 'Petites annonces, page 2', '/fr/classifieds?page=2'),
      front('category', 'Catégorie d\'annonces', '/fr/classifieds/c/velos-mobilite'),
      front('detail', 'Fiche annonce', '/fr/classifieds/a/velo-ville-piste-cyclable-seynod', { fullPage: false }),
      member('mine', 'Mes annonces', '/fr/classifieds/mine'),
      member('favorites', 'Annonces favorites', '/fr/classifieds/favorites'),
      org('index', 'Back-office annonces', 'classifieds'),
      admin('index', 'Super-Admin annonces', 'classifieds'),
    ],
  },
  {
    module: 'content', label: 'Contenus (types de contenu)',
    pages: [
      org('cms', 'Back-office CMS', 'cms'),
      admin('index', 'Super-Admin contenus', 'platform/content'),
      admin('types', 'Types de contenu', 'platform/content-types'),
    ],
  },
  {
    module: 'search', label: 'Recherche',
    pages: [
      front('index', 'Recherche', '/fr/search?q=annecy'),
      orgRoot('index', 'Recherche du back-office organisation', 'search'),
      admin('index', 'Super-Admin recherche', 'search'),
    ],
  },
  {
    module: 'subscriptions', label: 'Abonnements',
    pages: [
      front('index', 'Formules d\'abonnement', '/fr/subscriptions'),
      org('index', 'Back-office abonnements', 'subscriptions'),
      admin('index', 'Super-Admin abonnements', 'subscriptions'),
    ],
  },
  {
    module: 'portal', label: 'Portail client',
    pages: [member('account', 'Espace client', '/fr/account')],
  },
  {
    module: 'messaging', label: 'Messagerie',
    pages: [member('index', 'Messagerie', '/fr/messages')],
  },
  {
    module: 'notifications', label: 'Notifications',
    pages: [
      member('index', 'Notifications', '/fr/notifications'),
      member('preferences', 'Préférences de notification', '/fr/notifications/preferences'),
    ],
  },
  {
    module: 'privacy', label: 'Vie privée et consentement',
    pages: [
      front('withdrawal', 'Rétractation', '/fr/withdrawal'),
      member('profile', 'Profil et données personnelles', '/fr/auth/profil', { fullPage: false }),
    ],
  },
  {
    module: 'dashboard', label: 'Tableaux de bord',
    pages: [
      { id: 'org-index', label: 'Espace organisation (membres)', route: `${ORG}/members`, area: 'org-admin', profile: 'org-admin' },
      admin('index', 'Super-Admin tableau de bord', 'dashboard'),
      admin('stats', 'Super-Admin statistiques', 'stats'),
    ],
  },
  { module: 'crm', label: 'CRM', pages: [
    org('index', 'Back-office CRM', 'crm'),
    org('contacts', 'Contacts CRM', 'crm/contacts'),
    org('companies', 'Entreprises CRM', 'crm/companies'),
    admin('index', 'Super-Admin CRM', 'crm'),
  ] },
  { module: 'sales', label: 'Ventes', pages: [
    org('index', 'Back-office ventes', 'sales'),
    org('new', 'Nouveau document de vente', 'sales/new'),
    admin('index', 'Super-Admin ventes', 'sales'),
    admin('fec', 'Export FEC', 'sales/fec'),
  ] },
  { module: 'purchasing', label: 'Achats', pages: [
    org('index', 'Back-office achats', 'purchasing'),
    org('suppliers', 'Fournisseurs', 'purchasing/suppliers'),
    org('invoices', 'Factures fournisseurs', 'purchasing/invoices'),
    admin('index', 'Super-Admin achats', 'purchasing'),
  ] },
  { module: 'banking', label: 'Banque', pages: [
    org('index', 'Back-office banque', 'banking'),
    org('accounts', 'Comptes bancaires', 'banking/accounts'),
    admin('index', 'Super-Admin banque', 'banking'),
  ] },
  { module: 'tax', label: 'Taxes', pages: [
    org('index', 'Back-office taxes', 'tax'),
    admin('index', 'Super-Admin taxes', 'tax'),
  ] },
  { module: 'logistics', label: 'Logistique', pages: [
    org('index', 'Back-office logistique', 'logistics'),
    org('stock', 'Stock', 'logistics/stock'),
    org('items', 'Articles', 'logistics/items'),
    admin('index', 'Super-Admin logistique', 'logistics'),
  ] },
  { module: 'payments', label: 'Paiements', pages: [
    org('index', 'Back-office paiements', 'payments'),
  ] },
  { module: 'api', label: 'API publique et jetons', pages: [
    org('tokens', 'Jetons API', 'api-tokens'),
    admin('tokens', 'Super-Admin jetons API', 'platform/api-tokens'),
  ] },
  { module: 'webhooks', label: 'Webhooks', pages: [
    org('index', 'Back-office webhooks', 'webhooks'),
    admin('index', 'Super-Admin webhooks', 'platform/webhooks'),
  ] },
  { module: 'sites', label: 'Sites', pages: [
    orgRoot('index', 'Sites de l\'organisation', 'sites'),
    admin('index', 'Super-Admin sites', 'platform/sites'),
    admin('site', 'Super-Admin site', 'site'),
  ] },
  { module: 'moderation', label: 'Modération', pages: [
    orgRoot('index', 'Modération organisation', 'moderation'),
    admin('index', 'Super-Admin modération', 'moderation'),
  ] },
  { module: 'permissions', label: 'Permissions, rôles et équipes', pages: [
    orgRoot('roles', 'Rôles organisation', 'roles'),
    orgRoot('members', 'Membres organisation', 'members'),
    org('teams', 'Équipes', 'teams'),
    org('staff', 'Personnel', 'staff'),
    admin('roles', 'Super-Admin rôles', 'roles'),
    admin('users', 'Super-Admin utilisateurs', 'users'),
    admin('organizations', 'Super-Admin organisations', 'organizations'),
    admin('organization', 'Super-Admin gouvernance Mairie d\'Annecy', 'organizations/mairie-annecy'),
  ] },
  { module: 'exports', label: 'Exports et imports', pages: [
    orgRoot('exports', 'Exports organisation', 'exports'),
    orgRoot('imports', 'Imports organisation', 'imports'),
    admin('exports', 'Super-Admin exports', 'exports'),
    admin('imports', 'Super-Admin imports', 'imports'),
  ] },
];

const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const AREAS: readonly string[] = ['front', 'org-admin', 'super-admin'];
const PROFILES: readonly string[] = ['anonymous', 'member', 'org-admin', 'super-admin'];

/** Valide le manifeste : identifiants, doublons, routes, espaces et profils. Renvoie la liste des erreurs. */
export function validateManifest(modules: readonly ScreenshotModule[]): string[] {
  const errors: string[] = [];
  const seenModules = new Set<string>();
  for (const mod of modules) {
    if (!ID_RE.test(mod.module)) errors.push(`module invalide : "${mod.module}"`);
    if (seenModules.has(mod.module)) errors.push(`module en double : "${mod.module}"`);
    seenModules.add(mod.module);
    if (!mod.label) errors.push(`${mod.module} : libellé manquant`);
    const seenPages = new Set<string>();
    for (const page of mod.pages) {
      const where = `${mod.module}/${page.id}`;
      if (!ID_RE.test(page.id)) errors.push(`${where} : identifiant de page invalide`);
      if (seenPages.has(page.id)) errors.push(`${where} : page en double`);
      seenPages.add(page.id);
      if (!page.label) errors.push(`${where} : libellé manquant`);
      if (!page.route.startsWith('/')) errors.push(`${where} : route "${page.route}" doit commencer par /`);
      if (!AREAS.includes(page.area)) errors.push(`${where} : espace inconnu "${page.area}"`);
      if (!PROFILES.includes(page.profile)) errors.push(`${where} : profil inconnu "${page.profile}"`);
      if (page.area === 'org-admin' && page.profile !== 'org-admin' && page.profile !== 'super-admin') errors.push(`${where} : le back-office organisation exige un profil org-admin ou super-admin`);
      if (page.area === 'super-admin' && page.profile !== 'super-admin') errors.push(`${where} : le Super-Admin exige le profil super-admin`);
    }
  }
  return errors;
}

/** Fusionne les ébauches `screenshots.ts` des modules (créées par module:new) absentes du manifeste central. */
export async function loadManifest(modulesDir = join(process.cwd(), 'src', 'modules')): Promise<ScreenshotModule[]> {
  const merged: ScreenshotModule[] = [...screenshotManifest];
  if (!existsSync(modulesDir)) return merged;
  for (const entry of readdirSync(modulesDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) continue;
    const file = join(modulesDir, entry.name, 'screenshots.ts');
    if (!existsSync(file)) continue;
    const loaded = (await import(pathToFileURL(file).href)) as { default?: ScreenshotModule };
    const decl = loaded.default;
    if (!decl || !Array.isArray(decl.pages)) continue;
    const existing = merged.findIndex((m) => m.module === decl.module);
    if (existing === -1) merged.push(decl);
    else if (decl.pages.length > 0 && merged[existing].stub) merged[existing] = decl;
  }
  return merged;
}
