/**
 * Lighthouse CI configuration — performance, a11y, best-practices, SEO gates
 * across all 4 locales (fr, en, es, ar) including RTL.
 *
 * Reads session cookies from .a11y-cookies.json (created by tests/a11y/setup.ts).
 */

const fs = require('node:fs');
const path = require('node:path');

const BASE = process.env.A11Y_BASE_URL || 'http://localhost:4321';

// Detect Chrome executable — prefer env var, then Playwright's, then system default
function findChrome() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  try {
    const { chromium } = require('@playwright/test');
    const exe = chromium.executablePath();
    if (exe && fs.existsSync(exe)) return exe;
  } catch { /* Playwright not installed or no browser */ }
  return undefined;
}

const chromePath = findChrome();
const COOKIES_PATH = path.resolve(__dirname, '.a11y-cookies.json');

let userCookie = '';
let adminCookie = '';
// Boutique (tests/a11y/setup.ts) : cookie panier invité signé, commande en attente + jeton de suivi.
let shopCartCookie = '';
let shopOrder = null;
let shopSlugs = null;
// Commande livrée avec une demande de retour (RMA) : suivi public, fiche commande et retours admin.
let shopReturn = null;
// Abonnements : formule plateforme et abonnement actif du compte seedé.
let subscriptionsSeed = null;
// Rôles : organisation dont l'admin seedé est propriétaire (accès par site, journal d'audit).
let rolesOrg = null;
// Notifications : jeton de désinscription signé du compte seedé (page publique « noindex »).
let notificationsSeed = null;
// Forums : forum par défaut et sujet seedé (sondage, étiquette, réponse).
let forumsSeed = null;
let classifiedsSeed = null;
// Logistique : inventaires seedés (un en cours, un validé).
let logistics = null;
if (fs.existsSync(COOKIES_PATH)) {
  const data = JSON.parse(fs.readFileSync(COOKIES_PATH, 'utf-8'));
  userCookie = data.userCookie ?? '';
  adminCookie = data.adminCookie ?? '';
  shopCartCookie = data.shopCartCookie ?? '';
  shopOrder = data.shopOrder ?? null;
  shopSlugs = data.shopSlugs ?? null;
  shopReturn = data.shopReturn ?? null;
  subscriptionsSeed = data.subscriptionsSeed ?? null;
  rolesOrg = data.rolesOrg ?? null;
  notificationsSeed = data.notificationsSeed ?? null;
  forumsSeed = data.forumsSeed ?? null;
  classifiedsSeed = data.classifiedsSeed ?? null;
  logistics = data.logistics ?? null;
}

// ── Route definitions per locale ─────────────────────────────────────

const locales = ['fr', 'en', 'es', 'ar'];

const pageRoutes = {
  about:   { fr: 'a-propos', en: 'about', es: 'acerca-de', ar: 'من-نحن' },
  contact: { fr: 'contact',  en: 'contact', es: 'contacto', ar: 'اتصل-بنا' },
  legal:   { fr: 'mentions-legales', en: 'legal-notice', es: 'aviso-legal', ar: 'الشروط-القانونية' },
};

const authRoutes = {
  'sign-in':         { fr: 'connexion', en: 'sign-in', es: 'iniciar-sesion', ar: 'تسجيل-الدخول' },
  'sign-up':         { fr: 'inscription', en: 'sign-up', es: 'registro', ar: 'انشاء-حساب' },
  'forgot-password': { fr: 'mot-de-passe-oublie', en: 'forgot-password', es: 'contrasena-olvidada', ar: 'نسيت-كلمة-المرور' },
  'dashboard':       { fr: 'tableau-de-bord', en: 'dashboard', es: 'panel', ar: 'لوحة-التحكم' },
  'profile':         { fr: 'profil', en: 'profile', es: 'perfil', ar: 'الملف-الشخصي' },
};

// ── Build URL lists ──────────────────────────────────────────────────

const publicUrls = [];
for (const lang of locales) {
  publicUrls.push(`${BASE}/${lang}/`);
  for (const [, slugs] of Object.entries(pageRoutes)) {
    publicUrls.push(`${BASE}/${lang}/${slugs[lang]}`);
  }
  // Blog listing (route segment "blog" is not localized). Post/category/tag
  // detail pages need seeded demo content, not run before this CI job.
  publicUrls.push(`${BASE}/${lang}/blog`);
  // Public booking flow (route segment "bookings" is not localized). The resource
  // A11YROOM is seeded by tests/a11y/setup.ts (open 24/7, so slots always render).
  publicUrls.push(`${BASE}/${lang}/bookings`);
  publicUrls.push(`${BASE}/${lang}/bookings/A11YROOM`);
  // Catalogue public des abonnements (formule a11y-plan seedée).
  publicUrls.push(`${BASE}/${lang}/subscriptions`);
  for (const pageId of ['sign-in', 'sign-up', 'forgot-password']) {
    publicUrls.push(`${BASE}/${lang}/auth/${authRoutes[pageId][lang]}`);
  }
  // Fiche du produit seedé par tests/a11y/setup.ts (indexable, seuils standard).
  if (shopSlugs) publicUrls.push(`${BASE}/${lang}/shop/${encodeURIComponent(shopSlugs[lang])}`);
  // Forums : index, forum par défaut et sujet seedé (sondage, réponse, étiquette).
  publicUrls.push(`${BASE}/${lang}/forums`);
  if (forumsSeed) publicUrls.push(`${BASE}/${lang}/forums/${encodeURIComponent(forumsSeed.forumSlug)}`, `${BASE}/${lang}/forums/${encodeURIComponent(forumsSeed.forumSlug)}/t/${encodeURIComponent(forumsSeed.topicId)}`);
  publicUrls.push(`${BASE}/${lang}/classifieds`);
  if (classifiedsSeed) publicUrls.push(`${BASE}/${lang}/classifieds/c/${encodeURIComponent(classifiedsSeed.categorySlug)}`, `${BASE}/${lang}/classifieds/a/${encodeURIComponent(classifiedsSeed.adSlug)}`);
}

// Tunnel boutique (panier, commande, suivi) : pages privées « noindex » à dessein, auditées
// dans un lot à part (cookie panier) par tests/a11y/lhci-authed.cjs, sans « is-crawlable ».
const shopUrls = [];
for (const lang of locales) {
  if (shopCartCookie) shopUrls.push(`${BASE}/${lang}/shop/cart`, `${BASE}/${lang}/shop/checkout`);
  if (shopOrder) shopUrls.push(`${BASE}/${lang}/shop/order/${encodeURIComponent(shopOrder.id)}?t=${encodeURIComponent(shopOrder.token)}`);
  if (shopReturn) shopUrls.push(`${BASE}/${lang}/shop/order/${encodeURIComponent(shopReturn.orderId)}?t=${encodeURIComponent(shopReturn.token)}`);
}

// Lighthouse doesn't support per-URL headers in the config file,
// so authenticated pages are collected in separate runs via CI steps.
// We group all URLs here and use extraHeaders for the authenticated batch.

const authedUrls = [];
for (const lang of locales) {
  for (const pageId of ['dashboard', 'profile']) {
    authedUrls.push(`${BASE}/${lang}/auth/${authRoutes[pageId][lang]}`);
  }
  // Portail client (factures, commandes, réservations du compte seedé).
  authedUrls.push(`${BASE}/${lang}/account`);
  // Notifications (liste seedée, préférences) et désinscription par lien signé.
  authedUrls.push(`${BASE}/${lang}/notifications`, `${BASE}/${lang}/notifications/preferences`, `${BASE}/${lang}/messages`);
  if (notificationsSeed) authedUrls.push(`${BASE}/${lang}/notifications/unsubscribe?token=${encodeURIComponent(notificationsSeed.unsubscribeToken)}`);
  // Forum connecté : formulaire « nouveau sujet » (fil privé, sondage, étiquettes).
  // `?page=1` : URL distincte de la variante publique (rapports nommés par URL).
  if (forumsSeed) authedUrls.push(`${BASE}/${lang}/forums/${encodeURIComponent(forumsSeed.forumSlug)}?page=1`, `${BASE}/${lang}/forums/${encodeURIComponent(forumsSeed.forumSlug)}/new`);
  if (classifiedsSeed) authedUrls.push(`${BASE}/${lang}/classifieds/new`, `${BASE}/${lang}/classifieds/mine`, `${BASE}/${lang}/classifieds/favorites`, `${BASE}/${lang}/classifieds/saved-searches`);
}

const adminUrls = [];
const adminPages = ['stats', 'site', 'navigation', 'theme', 'blog', 'moderation'];
for (const lang of locales) {
  for (const page of adminPages) {
    adminUrls.push(`${BASE}/${lang}/admin/${page}`);
  }
  // Tableau de bord ERP (CA, marges, stock).
  adminUrls.push(`${BASE}/${lang}/admin/dashboard`);
  adminUrls.push(`${BASE}/${lang}/admin/orders`);
  if (shopOrder) adminUrls.push(`${BASE}/${lang}/admin/orders/${encodeURIComponent(shopOrder.id)}`);
  // Retours (RMA) : liste, fiche du retour seedé, fiche de sa commande (section retours).
  adminUrls.push(`${BASE}/${lang}/admin/returns`);
  if (shopReturn) adminUrls.push(`${BASE}/${lang}/admin/returns/${encodeURIComponent(shopReturn.id)}`, `${BASE}/${lang}/admin/orders/${encodeURIComponent(shopReturn.orderId)}`);
  // Logistique : inventaires (liste, en cours, validé) et grand livre de stock.
  adminUrls.push(`${BASE}/${lang}/admin/logistics/inventories`, `${BASE}/${lang}/admin/logistics/movements`, `${BASE}/${lang}/admin/logistics/items`);
  // Clés d'API publique (portées du registre, débit, expiration).
  adminUrls.push(`${BASE}/${lang}/admin/platform/api-tokens`);
  if (logistics) adminUrls.push(`${BASE}/${lang}/admin/logistics/inventories/${encodeURIComponent(logistics.openCountId)}`, `${BASE}/${lang}/admin/logistics/inventories/${encodeURIComponent(logistics.validatedCountId)}`);
  // Exports FEC (liste avec un export prêt et un export en échec seedés, formulaire de génération).
  adminUrls.push(`${BASE}/${lang}/admin/sales/fec`);
  // Taux de change (devise de tenue, taux BCE et forçage manuel seedés).
  adminUrls.push(`${BASE}/${lang}/admin/sales/fx`);
  adminUrls.push(`${BASE}/${lang}/admin/purchasing`);
  adminUrls.push(`${BASE}/${lang}/admin/purchasing/settings`);
  adminUrls.push(`${BASE}/${lang}/admin/purchasing/invoices`);
  adminUrls.push(`${BASE}/${lang}/admin/purchasing/reorder`);
  adminUrls.push(`${BASE}/${lang}/admin/purchasing/returns`);
  adminUrls.push(`${BASE}/${lang}/admin/purchasing/sepa`);
  adminUrls.push(`${BASE}/${lang}/admin/purchasing/imports`);
  adminUrls.push(`${BASE}/${lang}/admin/banking`);
  adminUrls.push(`${BASE}/${lang}/admin/banking/settings`);
  adminUrls.push(`${BASE}/${lang}/admin/accounting`);
  // Facturation électronique : back-office organisation (Librairie des Arcades seedée) et supervision Super-Admin.
  for (const sub of ['', '/ereporting', '/directory', '/settings']) adminUrls.push(`${BASE}/${lang}/organizations/librairie-arcades-sainte-claire/admin/einvoicing${sub}`);
  adminUrls.push(`${BASE}/${lang}/admin/einvoicing/supervision`);
  // Exports, imports, recherche globale et réglages de recherche (lot 4).
  for (const sub of ['exports', 'imports', 'search?q=a11y', 'settings/search']) adminUrls.push(`${BASE}/${lang}/admin/${sub}`);

  adminUrls.push(`${BASE}/${lang}/admin/subscriptions`);
  if (subscriptionsSeed) {
    adminUrls.push(`${BASE}/${lang}/admin/subscriptions/plans/${encodeURIComponent(subscriptionsSeed.planId)}`);
    adminUrls.push(`${BASE}/${lang}/admin/subscriptions/${encodeURIComponent(subscriptionsSeed.subscriptionId)}`);
  }
  // Organisation : rôles (grille des modules), accès par site et journal d'audit.
  // Exploitation (H17) : écrans plateforme et organisation.
  adminUrls.push(`${BASE}/${lang}/admin/operations`);
  if (rolesOrg) adminUrls.push(`${BASE}/${lang}/organizations/${encodeURIComponent(rolesOrg.slug)}/operations`);
  if (rolesOrg) for (const sub of ['roles', 'sites', 'audit', 'moderation', 'exports', 'imports', 'search?q=a11y', 'search-settings']) adminUrls.push(`${BASE}/${lang}/organizations/${encodeURIComponent(rolesOrg.slug)}/${sub}`);
  // Forums : catégories / étiquettes et politique de sanctions.
  adminUrls.push(`${BASE}/${lang}/admin/forums`, `${BASE}/${lang}/admin/forums/sanctions`);
  adminUrls.push(`${BASE}/${lang}/admin/classifieds`, `${BASE}/${lang}/admin/classifieds/categories`, `${BASE}/${lang}/admin/classifieds/attributes`, `${BASE}/${lang}/admin/classifieds/ads`);
}

module.exports = {
  ci: {
    collect: {
      url: publicUrls,
      numberOfRuns: 1,
      settings: {
        chromeFlags: '--no-sandbox --disable-setuid-sandbox --disable-dev-shm-usage --disable-gpu --disable-extensions --disable-component-extensions-with-background-pages',
        preset: 'desktop',
        maxWaitForLoad: 45000,
        ...(chromePath ? { chromePath } : {}),
      },
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.9 }],
        'categories:accessibility': ['error', { minScore: 0.9 }],
        'categories:best-practices': ['error', { minScore: 0.9 }],
        'categories:seo': ['error', { minScore: 0.9 }],
        // Budgets de poids (H15, octets transférés) : marge ~25 % sur le maximum mesuré ;
        // aucune ressource tierce (CSP stricte, pas de CDN externe). Voir docs/lighthouse.md.
        'resource-summary:script:size': ['error', { maxNumericValue: 250_000 }],
        'resource-summary:stylesheet:size': ['error', { maxNumericValue: 250_000 }],
        'resource-summary:document:size': ['error', { maxNumericValue: 1_100_000 }],
        'resource-summary:image:size': ['error', { maxNumericValue: 1_200_000 }],
        'resource-summary:total:size': ['error', { maxNumericValue: 2_000_000 }],
        'resource-summary:third-party:count': ['error', { maxNumericValue: 0 }],
      },
    },
    upload: {
      // Sortie brute locale (ignorée par git, jamais de stockage public) ; seules les copies
      // renommées et caviardées par tests/helpers/lighthouse-report.cjs sont versionnées.
      target: 'filesystem',
      outputDir: '.lighthouseci/filesystem',
    },
  },
  // Exported for use by CI scripts to run separate authenticated batches
  _authedUrls: authedUrls,
  _adminUrls: adminUrls,
  _userCookie: userCookie,
  _adminCookie: adminCookie,
  _shopUrls: shopUrls,
  _shopCartCookie: shopCartCookie,
};
