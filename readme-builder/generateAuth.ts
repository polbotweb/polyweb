import { PATHS, listFiles, listTree, claimTestsByPattern } from './utils';
import { i18n, type Lang } from './i18n';

const AUTH_LIB_FILES = [
  'auth.ts', 'auth-client.ts', 'auth-data.ts', 'auth-guards.ts',
  'permissions.ts', 'audit.ts', 'rate-limit.ts', 'sanitize.ts',
];

const FLOWS: Record<Lang, string> = {
  en: '- Sign up (username + email + password)\n- Email login\n- Email verification\n- Password reset\n- Account deletion (GDPR)\n- Admin impersonation',
  fr: "- Inscription (username + email + mot de passe)\n- Connexion par email\n- Vérification d'email\n- Réinitialisation de mot de passe\n- Suppression de compte (RGPD)\n- Impersonation admin",
  ar: '- التسجيل (اسم المستخدم + البريد + كلمة المرور)\n- تسجيل الدخول بالبريد الإلكتروني\n- التحقق من البريد الإلكتروني\n- إعادة تعيين كلمة المرور\n- حذف الحساب (RGPD)\n- انتحال هوية المسؤول',
  es: '- Registro (username + email + contraseña)\n- Inicio de sesión por email\n- Verificación de email\n- Restablecimiento de contraseña\n- Eliminación de cuenta (RGPD)\n- Impersonación de admin',
};

const ROLES: Record<Lang, string> = {
  en: '- **user** — standard access\n- **admin** — full access + impersonation\n- Organizations: creation, invitations, members, custom roles',
  fr: '- **user** — accès standard\n- **admin** — accès complet + impersonation\n- Organisations : création, invitations, membres, rôles personnalisés',
  ar: '- **user** — وصول قياسي\n- **admin** — وصول كامل + انتحال الهوية\n- المنظمات: الإنشاء، الدعوات، الأعضاء، الأدوار المخصصة',
  es: '- **user** — acceso estándar\n- **admin** — acceso completo + impersonación\n- Organizaciones: creación, invitaciones, miembros, roles personalizados',
};

const SECURITY: Record<Lang, string> = {
  en: '- Automatic audit trail on all sensitive actions\n- In-memory rate limiting\n- Input sanitization\n- Guards on protected routes\n- `middleware.ts` injects auth session on every request',
  fr: '- Audit trail automatique sur toutes les actions sensibles\n- Rate limiting in-memory\n- Sanitization des inputs\n- Guards sur les routes protégées\n- `middleware.ts` injecte la session auth sur chaque requête',
  ar: '- سجل تدقيق تلقائي على جميع الإجراءات الحساسة\n- تحديد معدل الطلبات في الذاكرة\n- تطهير المدخلات\n- حراسة المسارات المحمية\n- `middleware.ts` يضخ جلسة المصادقة في كل طلب',
  es: '- Audit trail automático en todas las acciones sensibles\n- Rate limiting en memoria\n- Sanitización de inputs\n- Guards en rutas protegidas\n- `middleware.ts` inyecta la sesión auth en cada petición',
};


const MULTI_ORG_AND_SOLO: Record<Lang, string> = {
  fr: [
    '### Architecture Multi-Organisations, Mode Solo, Profils de déploiement & Isolation RLS (Phase 0A)',
    '',
    'Polyweb unifie l’administration plateforme et les espaces d’organisation sur un socle unique (`src/core/tenancy/`), sans duplication de logique métier.',
    '',
    '#### Profils de déploiement d’instance (`platform_deployment_settings`)',
    '- **`solo`** : instance mono-propriétaire (ex. un artisan ou commerçant indépendant). Masque toute l’interface multi-organisations (sélecteur, membres, rôles, équipes, création d’organisation) tout en donnant accès aux 14 modules métier dans un espace personnel unique.',
    '- **`multi_org`** : instance de collectivité ou place multi-organisations. Les utilisateurs rejoignent des organisations ; un espace personnel n’est créé à l’inscription que si l’option `allowPersonalWorkspaces` est activée.',
    '- **`hybrid`** (défaut) : organisations d’équipe et espaces personnels Solo coexistent sur la même instance.',
    '- **Bascule à chaud** : modifiable depuis la console Super-Admin (`/[lang]/admin/organizations`) ou par variable d’environnement `POLYWEB_DEPLOYMENT_PROFILE`, sans aucune migration de données, avec traçabilité dans `audit_log` (`tenancy.deployment.update`).',
    '- **Options par instance** : `allowSelfServiceOrgCreation`, `allowPersonalWorkspaces`, `requireApprovalForNewOrgs`.',
    '',
    '#### Mode Solo (espace personnel)',
    '- **Création automatique et idempotente** : à chaque inscription (si autorisé par le profil), `ensurePersonalWorkspace` crée une organisation à un seul membre (`org_governance.kind = "personal"`, rôle `owner`). Les utilisateurs existants sont backfillés par la migration `0062`.',
    '- **Interface adaptée** : `OrgSidebar` masque Membres, Rôles et Sites, affiche le groupe *Mon espace* et donne accès aux 14 modules métier.',
    '- **Passage en équipe en 1 clic** : depuis *Paramètres* (`POST /api/organizations/[slug]/upgrade-to-team`), l’espace bascule en `kind = "organization"` sans aucune migration de données (toutes les tables portent déjà `organization_id`).',
    '',
    '#### Back-office d’organisation : les 14 modules métier + briques plateforme',
    'Accessibles sous `/[lang]/organizations/[slug]/admin/<module>/*`, protégés par `requireOrgPermission` (authentification, suspension, activation du module dans `org_module_settings`, `tenantPermission`) et filtrés dynamiquement dans `OrgSidebar` :',
    '- **Commerce** : `shop` (produits), `orders` (commandes), `returns` (retours RMA), `subscriptions`, `bookings`.',
    '- **Finance & Compta** : `sales` (devis, factures, avoirs, FEC, FX, profil vendeur), `purchasing` (commandes, fournisseurs, factures, réceptions, retours, SEPA, réapprovisionnement, réglages), `banking` (comptes, imports, relevés, rapprochements, règles, grand livre), `accounting` (plan comptable), `tax`.',
    '- **Logistique & CRM** : `logistics` (expéditions, entrepôts, articles, stock, mouvements, inventaires), `crm` (opportunités, contacts, sociétés).',
    '- **Contenu, Formation & Communauté** : `blog`, `services`, `events`, `formations`, `courses`, `media`, `forums`, `classifieds`, `moderation`.',
    '- **Outils & Plateforme** : `exports`, `imports`, `search`, `operations`, `api-tokens`, `webhooks`, `payments` (ouverts aux rôles `orgOwner` et `orgAdmin` sur leur organisation uniquement).',
    '- Les anciennes routes doublons `/[lang]/[organization]/admin/{blog,services}/*` redirigent en **301** vers `/[lang]/organizations/[slug]/admin/*`.',
    '',
    '#### Guide par profil utilisateur',
    '- **Utilisateur Solo** : s’inscrit, accède directement à son espace personnel et aux 14 modules sans jargon d’équipe ; peut passer en organisation complète à tout moment.',
    '- **Membre / Employé d’organisation** : ne voit dans `OrgSidebar` que les modules activés pour l’organisation et autorisés par son rôle dynamique (`organization_role` + `site_access`).',
    '- **Propriétaire / Admin d’organisation (`orgOwner` / `orgAdmin`)** : pilote tous les modules activés de son organisation, ses jetons API, webhooks, paiements/remboursements, membres, rôles et sites.',
    '- **Super-Admin global** : dispose de la console multi-organisations (`/[lang]/admin/organizations` et `/[lang]/admin/organizations/[slug]`) avec métriques agrégées, profil de déploiement, statut actif/suspendu, plan, quotas, activation granulaire des modules et **mode supervision** (bandeau visible + audit `tenancy.supervision.{start,access,stop}`).',
    '- **Développeur** : utiliser `tenantScope(table.organizationId, orgId)` (`src/core/tenancy/scope.ts`), `withTenantTransaction(orgId, fn)` (`src/core/tenancy/rls.ts`), `requireOrgPermission` (`src/lib/auth-guards.ts`) et `resolveAdminTenant` (`src/lib/admin/tenant-context.ts`).',
    '',
    '#### Isolation en défense en profondeur (D1)',
    '- **Applicatif** : `tenantScope()` + `assertTenantOwnership()` + `tenantPermission()`.',
    '- **PostgreSQL Row-Level Security (`src/database/infra/04-rls.sql`)** : rôle `polyweb_tenant` (`NOBYPASSRLS`), fonctions `app_current_org_id()`, `app_rls_enforced()`, `app_tenant_matches()`, `ENABLE + FORCE ROW LEVEL SECURITY` appliqués automatiquement sur les **129+ tables métier** portant `organization_id`. Les lectures croisées renvoient 0 ligne et les écritures croisées échouent avec le code SQL `42501`.',
  ].join('\n'),
  en: [
    '### Multi-Organization Architecture, Solo Mode, Deployment Profiles & PostgreSQL RLS (Phase 0A)',
    '',
    'Polyweb unifies platform administration and organization workspaces on a single core (`src/core/tenancy/`) with zero duplicated business logic.',
    '',
    '#### Instance Deployment Profiles (`platform_deployment_settings`)',
    '- **`solo`**: single-owner instance (e.g. an independent baker or shop). Hides all multi-org UI (switcher, members, roles, teams, org creation) while exposing all 14 business modules in one personal workspace.',
    '- **`multi_org`**: community / multi-org hub. Users join organizations; personal workspace on sign-up is created only when `allowPersonalWorkspaces` is enabled.',
    '- **`hybrid`** (default): team organizations and Solo personal workspaces coexist on the same instance.',
    '- **Live switching**: configurable in the Super-Admin console (`/[lang]/admin/organizations`) or via `POLYWEB_DEPLOYMENT_PROFILE`, with zero data migration and full `audit_log` trail (`tenancy.deployment.update`).',
    '- **Per-instance toggles**: `allowSelfServiceOrgCreation`, `allowPersonalWorkspaces`, `requireApprovalForNewOrgs`.',
    '',
    '#### Solo Mode (Personal Workspace)',
    '- **Idempotent auto-creation**: on sign-up (when allowed by profile), `ensurePersonalWorkspace` creates an organization of one (`org_governance.kind = "personal"`, role `owner`). Existing users are backfilled by migration `0062`.',
    '- **Adaptive UI**: `OrgSidebar` hides Members, Roles and Sites, shows *My workspace*, and exposes all 14 business modules.',
    '- **1-click upgrade to team**: from Settings (`POST /api/organizations/[slug]/upgrade-to-team`), flips `kind` to `"organization"` with zero data migration.',
    '',
    '#### Organization Back-Office (14 Business Modules + Platform Bricks)',
    'Available under `/[lang]/organizations/[slug]/admin/<module>/*`, guarded by `requireOrgPermission` and dynamically filtered in `OrgSidebar`: `shop`, `orders`, `returns`, `subscriptions`, `bookings`, `sales`, `purchasing`, `banking`, `accounting`, `tax`, `logistics`, `crm`, `blog`, `services`, `events`, `formations`, `courses`, `media`, `forums`, `classifieds`, `moderation`, `exports`, `imports`, `search`, `operations`, `api-tokens`, `webhooks`, `payments`. Legacy `/[lang]/[organization]/admin/{blog,services}/*` routes redirect with **301**.',
    '',
    '#### Defense-in-Depth Isolation (D1)',
    '- **Application layer**: `tenantScope()`, `assertTenantOwnership()`, `tenantPermission()`.',
    '- **PostgreSQL Row-Level Security (`src/database/infra/04-rls.sql`)**: `polyweb_tenant` (`NOBYPASSRLS`), `ENABLE + FORCE ROW LEVEL SECURITY` on all **129+ tenant tables** with `organization_id`. Cross-org reads return 0 rows; cross-org writes fail with SQLSTATE `42501`.',
"\n#### Phase 0B: Teams, Staff, Pre-packaged Business Roles, Legal Profile, Per-Org CMS & France 2026 Compliance\n- **Teams & Staff (`org_teams`, `org_team_members`, `org_staff_profiles`)**: internal departments and employee profiles (job title, contract type, hourly cost, billable rate, weekly capacity, visibility `public` / `org_only` / `managers_only`) under `/[lang]/organizations/[slug]/admin/{teams,staff}`.\n- **Pre-packaged business roles**: 14 sector presets (`commerce`, `mairie`, `association`, `artisan`, `general`) validated against `statement`, installable in 1 click into `organization_role` and customizable.\n- **Organization legal profile (`org_legal_profiles`)**: full LCEN & fiscal identity feeding 1-click legal page generation (Legal notice, Terms of sale, Privacy, Withdrawal) and invoices.\n- **Per-org CMS (D5)**: `organization_id` + `site_id` on `pages`, `site_settings`, `theme_settings`, `navigation_menus`, and `consent_settings`, rendered on an isolated public frontend `/[lang]/o/[slug]/[pageSlug]`.\n- **France 2026 compliance**: 4 mandatory B2B invoice mentions (seller/buyer SIREN, delivery address if different, operation nature, VAT on debits) in PDF/HTML & Factur-X CII EN 16931; **1-click contract withdrawal button** (EU Directive 2023/2673, mandatory since June 19, 2026) in footer & `/[lang]/withdrawal` with 14-day check, L. 221-28 exemptions, durable receipt & automatic RMA.",
  ].join('\n'),
  es: [
    '### Arquitectura Multi-Organización, Modo Solo, Perfiles de despliegue y RLS PostgreSQL (Fase 0A)',
    '',
    '- **Perfiles de instancia (`solo`, `multi_org`, `hybrid`)** configurables en caliente desde la consola Super-Admin (`/[lang]/admin/organizations`) con auditoría y sin migración de datos, más opciones `allowSelfServiceOrgCreation`, `allowPersonalWorkspaces` y `requireApprovalForNewOrgs`.',
    '- **Modo Solo** : espacio personal (`kind = "personal"`) creado automáticamente al registrarse (y backfill en migración `0062`), barra lateral simplificada sin miembros/roles/sitios, y paso a organización de equipo en 1 clic sin migración.',
    '- **14 módulos de negocio + bloques plataforma** disponibles en `/[lang]/organizations/[slug]/admin/*` bajo `requireOrgPermission` y `OrgSidebar` dinámico, con consola Super-Admin (gobernanza, cuotas, módulos por organización y modo supervisión auditado).',
    '- **Aislamiento RLS PostgreSQL (`04-rls.sql`)** : `tenantScope()` + `ENABLE/FORCE ROW LEVEL SECURITY` en las **129+ tablas** con `organization_id` (rol `polyweb_tenant` `NOBYPASSRLS`).',
"\n- **Fase 0B** : equipos y personal (`org_teams`, `org_staff_profiles`), 14 roles de negocio sectoriales en 1 clic, perfil legal (`org_legal_profiles`) con generador de paginas legales, CMS aislado por organizacion (`/[lang]/o/[slug]`), 4 menciones B2B 2026 en Factur-X y boton de desistimiento en 1 clic (`/[lang]/withdrawal`, junio 2026).",
  ].join('\n'),
  ar: [
    '### بنية تعدد المنظمات، الوضع الفردي، ملفات النشر وعزل PostgreSQL RLS (المرحلة 0A)',
    '',
    '- **ملفات نشر المثيل (`solo`، `multi_org`، `hybrid`)** قابلة للتبديل الفوري من لوحة المشرف العام (`/[lang]/admin/organizations`) مع سجل تدقيق ودون أي ترحيل للبيانات.',
    '- **الوضع الفردي (Solo)** : مساحة شخصية تُنشأ تلقائياً عند التسجيل (`kind = "personal"`) مع إخفاء واجهات الأعضاء والأدوار، وترقية بنقرة واحدة إلى منظمة فريق دون ترحيل.',
    '- **14 وحدة أعمال + أدوات المنصة** متاحة في `/[lang]/organizations/[slug]/admin/*` عبر `requireOrgPermission` وقائمة `OrgSidebar` ديناميكية، مع وضع إشراف المشرف العام الموثق في سجل التدقيق.',
    '- **عزل PostgreSQL RLS (`04-rls.sql`)** : `tenantScope()` + `ENABLE/FORCE ROW LEVEL SECURITY` على أكثر من **129 جدولاً** يحمل `organization_id`.',
"\n- **المرحلة 0B** : الفرق والموظفون (`org_teams`, `org_staff_profiles`)، 14 دوراً مهنياً جاهزاً بنقرة واحدة، الملف القانوني (`org_legal_profiles`) مع توليد الصفحات القانونية، نظام محتوى معزول لكل منظمة (`/[lang]/o/[slug]`)، بيانات الفواتير B2B 2026 في Factur-X وزر الانسحاب بنقرة واحدة (`/[lang]/withdrawal`).",
  ].join('\n'),
};

export async function generateAuth(lang: Lang, assigned: Set<string> = new Set()): Promise<string> {
  const s = i18n.sections;
  const sub = i18n.subsections;

  let out = `## ${s.auth[lang]}\n\n`;

  // ── Files (auth-relevant only) ───────────────────────────────────────────
  out += `### ${sub.files[lang]}\n\n`;
  out += '```\n';
  const libFiles = await listFiles(PATHS.lib);
  const authLibFiles = libFiles.filter(f => AUTH_LIB_FILES.includes(f)).sort();
  if (authLibFiles.length > 0) {
    out += 'src/lib/ (auth)\n';
    for (const f of authLibFiles) out += `  ${f}\n`;
  }
  // Actions: top-level only (admin/, org/, index.ts — no individual files)
  const actionsTree = await listTree(PATHS.actions, 1, 1);
  if (actionsTree) out += `src/actions/\n${actionsTree}`;
  out += 'src/middleware.ts\n';
  out += '```\n\n';

  // ── Flows ────────────────────────────────────────────────────────────────
  out += `### ${sub.flows[lang]}\n\n${FLOWS[lang]}\n\n`;

  // ── Roles & Organizations ────────────────────────────────────────────────
  out += `### ${sub.roles[lang]}\n\n${ROLES[lang]}\n\n`;

  // ── Multi-Org, Solo, Deployment Profiles & RLS ───────────────────────────
  out += `${MULTI_ORG_AND_SOLO[lang]}\n\n`;

  // ── Security & Audit ─────────────────────────────────────────────────────
  out += `### ${sub.security[lang]}\n\n${SECURITY[lang]}\n\n`;

  // ── Tests ────────────────────────────────────────────────────────────────
  const testFiles = await claimTestsByPattern([
    'auth', 'audit', 'permissions', 'rate-limit', 'middleware',
    'auth-guards', 'production-hardening', 'extract-ip', 'mask-utils', 'tenancy', 'org-backoffice',
  ], assigned);
  if (testFiles.length > 0) {
    out += `### ${sub.tests[lang]}\n\n`;
    for (const f of testFiles) out += `- \`${f}\`\n`;
    out += '\n';
  }

  return out;
}
