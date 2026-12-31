/**
 * Traductions 4 langues (fr / en / es / ar) du socle multi-organisations (Phase 0A) :
 * - Groupes et libellés du back-office d'organisation
 * - Bandeau de mode supervision Super-Admin
 * - Console Super-Admin multi-organisations (statut, plan, quotas, modules)
 */
import type { Locale } from '@/i18n/config';
import type { OrgModuleGroup, OrgModuleId } from './modules';
import type { OrgGovernanceStatus, OrgPlan } from './schema';

export interface TenancyTranslations {
  readonly groups: Record<OrgModuleGroup | 'organization', string>;
  readonly modules: Record<OrgModuleId, string>;
  readonly supervision: {
    readonly badge: string;
    readonly banner: string;
    readonly auditNotice: string;
    readonly exit: string;
    readonly enter: string;
  };
  readonly governance: {
    readonly title: string;
    readonly subtitle: string;
    readonly backToOrgs: string;
    readonly statusLabel: string;
    readonly statuses: Record<OrgGovernanceStatus, string>;
    readonly suspendedReason: string;
    readonly suspendedNotice: string;
    readonly planLabel: string;
    readonly plans: Record<OrgPlan, string>;
    readonly maxMembers: string;
    readonly maxStorageMb: string;
    readonly maxApiRequestsPerDay: string;
    readonly unlimitedHint: string;
    readonly notes: string;
    readonly save: string;
    readonly saved: string;
    readonly modulesTitle: string;
    readonly modulesDescription: string;
    readonly enabled: string;
    readonly disabled: string;
    readonly moduleDisabledNotice: string;
    readonly manage: string;
    readonly metrics: {
      readonly totalOrgs: string;
      readonly activeOrgs: string;
      readonly suspendedOrgs: string;
      readonly totalMemberships: string;
      readonly totalSites: string;
    };
    readonly columns: {
      readonly status: string;
      readonly plan: string;
      readonly modules: string;
      readonly sites: string;
      readonly actions: string;
    };
  };
  readonly crud: {
    readonly createTitle: string;
    readonly empty: string;
    readonly save: string;
    readonly delete: string;
    readonly confirmDelete: string;
    readonly orgScopedNotice: string;
  };
  readonly solo: {
    readonly badge: string;
    readonly orgBadge: string;
    readonly workspaceGroup: string;
    readonly upgradeTitle: string;
    readonly upgradeDescription: string;
    readonly upgradeButton: string;
    readonly upgradeCta: string;
    readonly upgradeSuccess: string;
    readonly newNameLabel: string;
  };
  readonly deployment: {
    readonly title: string;
    readonly description: string;
    readonly profileLabel: string;
    readonly profiles: {
      readonly solo: string;
      readonly multi_org: string;
      readonly hybrid: string;
    };
    readonly profileHints: {
      readonly solo: string;
      readonly multi_org: string;
      readonly hybrid: string;
    };
    readonly allowSelfServiceOrgCreation: string;
    readonly allowPersonalWorkspaces: string;
    readonly requireApprovalForNewOrgs: string;
    readonly save: string;
    readonly saved: string;
  };
  readonly platformBricks: {
    readonly apiTokensTitle: string;
    readonly webhooksTitle: string;
    readonly paymentsTitle: string;
    readonly noSiteNotice: string;
  };
}

const fr: TenancyTranslations = {
  groups: {
    organization: 'Organisation',
    commerce: 'Commerce',
    finance: 'Finance & Compta',
    operations: 'Logistique & CRM',
    content: 'Contenu & Formation',
    community: 'Communauté',
    platform: 'Outils & Plateforme',
  },
  modules: {
    shop: 'Boutique (Produits)',
    orders: 'Commandes',
    returns: 'Retours (RMA)',
    subscriptions: 'Abonnements',
    bookings: 'Réservations',
    sales: 'Ventes & Factures',
    purchasing: 'Achats',
    banking: 'Banque',
      einvoicing: 'Facturation électronique',
    accounting: 'Comptabilité',
    tax: 'TVA & Fiscalité',
    logistics: 'Logistique & Stock',
    crm: 'CRM',
    blog: 'Blog',
    services: 'Services',
    events: 'Événements',
    formations: 'Formations',
    courses: 'Cours',
    media: 'Médias',
    forums: 'Forums',
    classifieds: 'Petites annonces',
    moderation: 'Modération',
    exports: 'Exports',
    imports: 'Imports',
    search: 'Recherche',
    operations: 'Exploitation',
    apiTokens: 'Jetons API',
    webhooks: 'Webhooks',
    payments: 'Paiements',
  },
  supervision: {
    badge: 'Mode supervision',
    banner: 'Vous consultez le back-office de cette organisation en tant que Super-Admin plateforme.',
    auditNotice: 'Chaque accès est tracé dans le journal d’audit.',
    exit: 'Quitter la supervision',
    enter: 'Superviser',
  },
  governance: {
    title: 'Gouvernance & Modules',
    subtitle: 'Pilotez le statut, le plan, les quotas et les modules activés pour cette organisation.',
    backToOrgs: 'Retour aux organisations',
    statusLabel: 'Statut',
    statuses: { active: 'Active', suspended: 'Suspendue' },
    suspendedReason: 'Motif de suspension',
    suspendedNotice: 'Cette organisation est actuellement suspendue par la plateforme.',
    planLabel: 'Offre / Plan',
    plans: { free: 'Gratuit', standard: 'Standard', pro: 'Pro', enterprise: 'Entreprise' },
    maxMembers: 'Quota membres (max)',
    maxStorageMb: 'Quota stockage (Mo)',
    maxApiRequestsPerDay: 'Quota API (requêtes / jour)',
    unlimitedHint: 'Laisser vide pour illimité',
    notes: 'Notes internes Super-Admin',
    save: 'Enregistrer la gouvernance',
    saved: 'Modifications enregistrées.',
    modulesTitle: 'Modules activés pour l’organisation',
    modulesDescription: 'Désactiver un module masque son accès dans le back-office de cette organisation sans supprimer ses données.',
    enabled: 'Activé',
    disabled: 'Désactivé',
    moduleDisabledNotice: 'Ce module est désactivé pour votre organisation.',
    manage: 'Gérer',
    metrics: {
      totalOrgs: 'Organisations',
      activeOrgs: 'Actives',
      suspendedOrgs: 'Suspendues',
      totalMemberships: 'Membres cumulés',
      totalSites: 'Sites',
    },
    columns: {
      status: 'Statut',
      plan: 'Plan',
      modules: 'Modules',
      sites: 'Sites',
      actions: 'Actions',
    },
  },
  crud: {
    createTitle: 'Ajouter un élément',
    empty: 'Aucun élément pour cette organisation.',
    save: 'Enregistrer',
    delete: 'Supprimer',
    confirmDelete: 'Supprimer cet élément ?',
    orgScopedNotice: 'Les données affichées et créées ici sont strictement cloisonnées à cette organisation.',
  },
  solo: {
    badge: 'Solo',
    orgBadge: 'Organisation',
    workspaceGroup: 'Mon espace',
    upgradeTitle: 'Passer en organisation (équipe)',
    upgradeDescription: 'Invitez des collaborateurs, gérez des rôles sur mesure et plusieurs sites. Toutes vos données des 14 modules sont conservées sans aucune migration.',
    upgradeButton: 'Activer le mode organisation',
    upgradeCta: 'Passer en équipe',
    upgradeSuccess: 'Votre espace est maintenant une organisation complète.',
    newNameLabel: 'Nom de votre organisation (optionnel)',
  },
  deployment: {
    title: 'Profil de déploiement de l’instance',
    description: 'Pilote le comportement global (Solo, Multi-organisations ou Hybride) et les règles d’ouverture sans aucune migration de données.',
    profileLabel: 'Profil actif',
    profiles: {
      solo: 'Solo (propriétaire unique)',
      multi_org: 'Multi-organisations (collectivité / place)',
      hybrid: 'Hybride (organisations + espaces Solo)',
    },
    profileHints: {
      solo: 'Masque toute l’interface multi-organisations (membres, équipes, créations d’organisations).',
      multi_org: 'Les utilisateurs rejoignent des organisations ; espace personnel créé seulement si autorisé ci-dessous.',
      hybrid: 'Organisations d’équipe et espaces personnels Solo coexistent sur la même instance.',
    },
    allowSelfServiceOrgCreation: 'Autoriser la création libre d’organisations',
    allowPersonalWorkspaces: 'Autoriser les espaces personnels Solo à l’inscription',
    requireApprovalForNewOrgs: 'Exiger une validation Super-Admin pour les nouvelles organisations',
    save: 'Enregistrer le profil',
    saved: 'Profil de déploiement enregistré.',
  },
  platformBricks: {
    apiTokensTitle: 'Jetons API de l’organisation',
    webhooksTitle: 'Webhooks de l’organisation',
    paymentsTitle: 'Paiements & remboursements de l’organisation',
    noSiteNotice: 'Aucun site rattaché à cette organisation. Créez ou associez un site dans la section Sites pour configurer ce module.',
  },
};

const en: TenancyTranslations = {
  groups: {
    organization: 'Organization',
    commerce: 'Commerce',
    finance: 'Finance & Accounting',
    operations: 'Logistics & CRM',
    content: 'Content & Learning',
    community: 'Community',
    platform: 'Tools & Platform',
  },
  modules: {
    shop: 'Shop (Products)',
    orders: 'Orders',
    returns: 'Returns (RMA)',
    subscriptions: 'Subscriptions',
    bookings: 'Bookings',
    sales: 'Sales & Invoices',
    purchasing: 'Purchasing',
    banking: 'Banking',
      einvoicing: 'E-Invoicing',
    accounting: 'Accounting',
    tax: 'Tax & VAT',
    logistics: 'Logistics & Stock',
    crm: 'CRM',
    blog: 'Blog',
    services: 'Services',
    events: 'Events',
    formations: 'Training',
    courses: 'Courses',
    media: 'Media',
    forums: 'Forums',
    classifieds: 'Classifieds',
    moderation: 'Moderation',
    exports: 'Exports',
    imports: 'Imports',
    search: 'Search',
    operations: 'Operations',
    apiTokens: 'API Tokens',
    webhooks: 'Webhooks',
    payments: 'Payments',
  },
  supervision: {
    badge: 'Supervision mode',
    banner: 'You are viewing this organization back-office as a platform Super-Admin.',
    auditNotice: 'Every access is recorded in the audit log.',
    exit: 'Exit supervision',
    enter: 'Supervise',
  },
  governance: {
    title: 'Governance & Modules',
    subtitle: 'Manage status, plan, quotas and enabled modules for this organization.',
    backToOrgs: 'Back to organizations',
    statusLabel: 'Status',
    statuses: { active: 'Active', suspended: 'Suspended' },
    suspendedReason: 'Suspension reason',
    suspendedNotice: 'This organization is currently suspended by the platform.',
    planLabel: 'Plan',
    plans: { free: 'Free', standard: 'Standard', pro: 'Pro', enterprise: 'Enterprise' },
    maxMembers: 'Max members quota',
    maxStorageMb: 'Storage quota (MB)',
    maxApiRequestsPerDay: 'API quota (requests / day)',
    unlimitedHint: 'Leave empty for unlimited',
    notes: 'Internal Super-Admin notes',
    save: 'Save governance',
    saved: 'Changes saved.',
    modulesTitle: 'Enabled modules for this organization',
    modulesDescription: 'Disabling a module hides it from this organization back-office without deleting its data.',
    enabled: 'Enabled',
    disabled: 'Disabled',
    moduleDisabledNotice: 'This module is disabled for your organization.',
    manage: 'Manage',
    metrics: {
      totalOrgs: 'Organizations',
      activeOrgs: 'Active',
      suspendedOrgs: 'Suspended',
      totalMemberships: 'Total memberships',
      totalSites: 'Sites',
    },
    columns: {
      status: 'Status',
      plan: 'Plan',
      modules: 'Modules',
      sites: 'Sites',
      actions: 'Actions',
    },
  },
  crud: {
    createTitle: 'Add item',
    empty: 'No items for this organization yet.',
    save: 'Save',
    delete: 'Delete',
    confirmDelete: 'Delete this item?',
    orgScopedNotice: 'Data displayed and created here is strictly scoped to this organization.',
  },
  solo: {
    badge: 'Solo',
    orgBadge: 'Organization',
    workspaceGroup: 'My workspace',
    upgradeTitle: 'Upgrade to team organization',
    upgradeDescription: 'Invite teammates, manage custom roles and multiple sites. All your data across the 14 modules stays intact with zero migration.',
    upgradeButton: 'Switch to organization mode',
    upgradeCta: 'Upgrade to team',
    upgradeSuccess: 'Your workspace is now a full organization.',
    newNameLabel: 'Organization name (optional)',
  },
  deployment: {
    title: 'Instance deployment profile',
    description: 'Controls global behavior (Solo, Multi-org or Hybrid) and self-service rules with zero data migration.',
    profileLabel: 'Active profile',
    profiles: {
      solo: 'Solo (single owner)',
      multi_org: 'Multi-organization (community / hub)',
      hybrid: 'Hybrid (organizations + Solo workspaces)',
    },
    profileHints: {
      solo: 'Hides all multi-org UI (members, teams, org creation).',
      multi_org: 'Users join organizations; personal workspace created only if enabled below.',
      hybrid: 'Team organizations and Solo personal workspaces coexist on the same instance.',
    },
    allowSelfServiceOrgCreation: 'Allow self-service organization creation',
    allowPersonalWorkspaces: 'Allow personal Solo workspaces on sign-up',
    requireApprovalForNewOrgs: 'Require Super-Admin approval for new organizations',
    save: 'Save profile',
    saved: 'Deployment profile saved.',
  },
  platformBricks: {
    apiTokensTitle: 'Organization API Tokens',
    webhooksTitle: 'Organization Webhooks',
    paymentsTitle: 'Organization Payments & Refunds',
    noSiteNotice: 'No site is linked to this organization yet. Attach a site under Sites to configure this module.',
  },
};

const es: TenancyTranslations = {
  groups: {
    organization: 'Organización',
    commerce: 'Comercio',
    finance: 'Finanzas y Contabilidad',
    operations: 'Logística y CRM',
    content: 'Contenido y Formación',
    community: 'Comunidad',
    platform: 'Herramientas y Plataforma',
  },
  modules: {
    shop: 'Tienda (Productos)',
    orders: 'Pedidos',
    returns: 'Devoluciones (RMA)',
    subscriptions: 'Suscripciones',
    bookings: 'Reservas',
    sales: 'Ventas y Facturas',
    purchasing: 'Compras',
    banking: 'Banca',
      einvoicing: 'Facturación electrónica',
    accounting: 'Contabilidad',
    tax: 'IVA y Fiscalidad',
    logistics: 'Logística y Stock',
    crm: 'CRM',
    blog: 'Blog',
    services: 'Servicios',
    events: 'Eventos',
    formations: 'Formaciones',
    courses: 'Cursos',
    media: 'Medios',
    forums: 'Foros',
    classifieds: 'Anuncios',
    moderation: 'Moderación',
    exports: 'Exportaciones',
    imports: 'Importaciones',
    search: 'Búsqueda',
    operations: 'Operaciones',
    apiTokens: 'Tokens API',
    webhooks: 'Webhooks',
    payments: 'Pagos',
  },
  supervision: {
    badge: 'Modo supervisión',
    banner: 'Está consultando el panel de esta organización como Super-Admin de plataforma.',
    auditNotice: 'Cada acceso queda registrado en el historial de auditoría.',
    exit: 'Salir de supervisión',
    enter: 'Supervisar',
  },
  governance: {
    title: 'Gobernanza y Módulos',
    subtitle: 'Gestione el estado, plan, cuotas y módulos activos de esta organización.',
    backToOrgs: 'Volver a organizaciones',
    statusLabel: 'Estado',
    statuses: { active: 'Activa', suspended: 'Suspendida' },
    suspendedReason: 'Motivo de suspensión',
    suspendedNotice: 'Esta organización está suspendida por la plataforma.',
    planLabel: 'Plan',
    plans: { free: 'Gratis', standard: 'Estándar', pro: 'Pro', enterprise: 'Empresa' },
    maxMembers: 'Cuota de miembros (máx.)',
    maxStorageMb: 'Cuota de almacenamiento (MB)',
    maxApiRequestsPerDay: 'Cuota API (peticiones / día)',
    unlimitedHint: 'Dejar vacío para ilimitado',
    notes: 'Notas internas de Super-Admin',
    save: 'Guardar gobernanza',
    saved: 'Cambios guardados.',
    modulesTitle: 'Módulos activos para la organización',
    modulesDescription: 'Desactivar un módulo oculta su acceso en el panel de la organización sin borrar sus datos.',
    enabled: 'Activado',
    disabled: 'Desactivado',
    moduleDisabledNotice: 'Este módulo está desactivado para su organización.',
    manage: 'Gestionar',
    metrics: {
      totalOrgs: 'Organizaciones',
      activeOrgs: 'Activas',
      suspendedOrgs: 'Suspendidas',
      totalMemberships: 'Miembros totales',
      totalSites: 'Sitios',
    },
    columns: {
      status: 'Estado',
      plan: 'Plan',
      modules: 'Módulos',
      sites: 'Sitios',
      actions: 'Acciones',
    },
  },
  crud: {
    createTitle: 'Añadir elemento',
    empty: 'No hay elementos para esta organización.',
    save: 'Guardar',
    delete: 'Eliminar',
    confirmDelete: '¿Eliminar este elemento?',
    orgScopedNotice: 'Los datos mostrados y creados aquí están estrictamente aislados a esta organización.',
  },
  solo: {
    badge: 'Solo',
    orgBadge: 'Organización',
    workspaceGroup: 'Mi espacio',
    upgradeTitle: 'Pasar a organización (equipo)',
    upgradeDescription: 'Invite a colaboradores, gestione roles personalizados y varios sitios. Todos sus datos de los 14 módulos se conservan sin migración.',
    upgradeButton: 'Activar modo organización',
    upgradeCta: 'Pasar a equipo',
    upgradeSuccess: 'Su espacio es ahora una organización completa.',
    newNameLabel: 'Nombre de la organización (opcional)',
  },
  deployment: {
    title: 'Perfil de despliegue de la instancia',
    description: 'Controla el comportamiento global (Solo, Multi-organización o Híbrido) sin migración de datos.',
    profileLabel: 'Perfil activo',
    profiles: {
      solo: 'Solo (propietario único)',
      multi_org: 'Multi-organización (colectividad / hub)',
      hybrid: 'Híbrido (organizaciones + espacios Solo)',
    },
    profileHints: {
      solo: 'Oculta toda la interfaz multi-organización (miembros, equipos, creación de organizaciones).',
      multi_org: 'Los usuarios se unen a organizaciones; espacio personal solo si está habilitado abajo.',
      hybrid: 'Organizaciones de equipo y espacios personales Solo coexisten en la misma instancia.',
    },
    allowSelfServiceOrgCreation: 'Permitir la creación libre de organizaciones',
    allowPersonalWorkspaces: 'Permitir espacios personales Solo al registrarse',
    requireApprovalForNewOrgs: 'Exigir aprobación Super-Admin para nuevas organizaciones',
    save: 'Guardar perfil',
    saved: 'Perfil de despliegue guardado.',
  },
  platformBricks: {
    apiTokensTitle: 'Tokens API de la organización',
    webhooksTitle: 'Webhooks de la organización',
    paymentsTitle: 'Pagos y reembolsos de la organización',
    noSiteNotice: 'No hay ningún sitio vinculado a esta organización. Vincule un sitio en Sitios para configurar este módulo.',
  },
};

const ar: TenancyTranslations = {
  groups: {
    organization: 'المنظمة',
    commerce: 'التجارة',
    finance: 'المالية والمحاسبة',
    operations: 'اللوجستيات وعلاقات العملاء',
    content: 'المحتوى والتدريب',
    community: 'المجتمع',
    platform: 'الأدوات والمنصة',
  },
  modules: {
    shop: 'المتجر (المنتجات)',
    orders: 'الطلبات',
    returns: 'المرتجعات',
    subscriptions: 'الاشتراكات',
    bookings: 'الحجوزات',
    sales: 'المبيعات والفواتير',
    purchasing: 'المشتريات',
    banking: 'البنوك',
      einvoicing: 'الفوترة الإلكترونية',
    accounting: 'المحاسبة',
    tax: 'الضرائب',
    logistics: 'اللوجستيات والمخزون',
    crm: 'إدارة العملاء',
    blog: 'المدونة',
    services: 'الخدمات',
    events: 'الفعاليات',
    formations: 'التكوينات',
    courses: 'الدورات',
    media: 'الوسائط',
    forums: 'المنتديات',
    classifieds: 'الإعلانات المبوبة',
    moderation: 'الإشراف',
    exports: 'التصدير',
    imports: 'الاستيراد',
    search: 'البحث',
    operations: 'التشغيل',
    apiTokens: 'رموز API',
    webhooks: 'الويب هوك',
    payments: 'المدفوعات',
  },
  supervision: {
    badge: 'وضع الإشراف',
    banner: 'أنت تستعرض لوحة تحكم هذه المنظمة بصفتك المشرف العام للمنصة.',
    auditNotice: 'يتم تسجيل كل دخول في سجل التدقيق.',
    exit: 'إنهاء الإشراف',
    enter: 'إشراف',
  },
  governance: {
    title: 'الحوكمة والوحدات',
    subtitle: 'إدارة الحالة والخطة والحصص والوحدات المفعلة لهذه المنظمة.',
    backToOrgs: 'العودة إلى المنظمات',
    statusLabel: 'الحالة',
    statuses: { active: 'نشطة', suspended: 'معلقة' },
    suspendedReason: 'سبب التعليق',
    suspendedNotice: 'هذه المنظمة معلقة حالياً من قبل المنصة.',
    planLabel: 'الخطة',
    plans: { free: 'مجاني', standard: 'قياسي', pro: 'احترافي', enterprise: 'مؤسسات' },
    maxMembers: 'الحد الأقصى للأعضاء',
    maxStorageMb: 'حصة التخزين (ميغابايت)',
    maxApiRequestsPerDay: 'حصة API (طلبات / يوم)',
    unlimitedHint: 'اتركه فارغاً ليكون غير محدود',
    notes: 'ملاحظات المشرف العام',
    save: 'حفظ الحوكمة',
    saved: 'تم حفظ التعديلات.',
    modulesTitle: 'الوحدات المفعلة للمنظمة',
    modulesDescription: 'تعطيل وحدة يخفيها من لوحة المنظمة دون حذف بياناتها.',
    enabled: 'مفعل',
    disabled: 'معطل',
    moduleDisabledNotice: 'هذه الوحدة معطلة لمنظمتك.',
    manage: 'إدارة',
    metrics: {
      totalOrgs: 'المنظمات',
      activeOrgs: 'النشطة',
      suspendedOrgs: 'المعلقة',
      totalMemberships: 'إجمالي العضويات',
      totalSites: 'المواقع',
    },
    columns: {
      status: 'الحالة',
      plan: 'الخطة',
      modules: 'الوحدات',
      sites: 'المواقع',
      actions: 'الإجراءات',
    },
  },
  crud: {
    createTitle: 'إضافة عنصر',
    empty: 'لا توجد عناصر لهذه المنظمة بعد.',
    save: 'حفظ',
    delete: 'حذف',
    confirmDelete: 'هل تريد حذف هذا العنصر؟',
    orgScopedNotice: 'البيانات المعروضة والمنشأة هنا معزولة تماماً لهذه المنظمة.',
  },
  solo: {
    badge: 'فردي',
    orgBadge: 'منظمة',
    workspaceGroup: 'مساحتي',
    upgradeTitle: 'الترقية إلى منظمة (فريق)',
    upgradeDescription: 'قم بدعوة أعضاء وإدارة الأدوار المخصصة وعدة مواقع. تبقى جميع بياناتك عبر الوحدات الـ14 محفوظة دون أي ترحيل.',
    upgradeButton: 'تفعيل وضع المنظمة',
    upgradeCta: 'الترقية إلى فريق',
    upgradeSuccess: 'أصبحت مساحتك الآن منظمة كاملة.',
    newNameLabel: 'اسم المنظمة (اختياري)',
  },
  deployment: {
    title: 'ملف نشر المثيل',
    description: 'يتحكم في السلوك العام (فردي، متعدد المنظمات أو هجين) دون أي ترحيل للبيانات.',
    profileLabel: 'الملف النشط',
    profiles: {
      solo: 'فردي (مالك واحد)',
      multi_org: 'متعدد المنظمات (مجموعة / مركز)',
      hybrid: 'هجين (منظمات + مساحات فردية)',
    },
    profileHints: {
      solo: 'يخفي جميع واجهات تعدد المنظمات (الأعضاء، الفرق، إنشاء المنظمات).',
      multi_org: 'ينضم المستخدمون إلى المنظمات؛ تُنشأ المساحة الشخصية فقط إذا كانت مفعلة أدناه.',
      hybrid: 'تتعايش منظمات الفرق والمساحات الشخصية الفردية على نفس المثيل.',
    },
    allowSelfServiceOrgCreation: 'السماح بإنشاء المنظمات ذاتياً',
    allowPersonalWorkspaces: 'السماح بالمساحات الشخصية الفردية عند التسجيل',
    requireApprovalForNewOrgs: 'اشتراط موافقة المشرف العام للمنظمات الجديدة',
    save: 'حفظ الملف',
    saved: 'تم حفظ ملف النشر.',
  },
  platformBricks: {
    apiTokensTitle: 'رموز API للمنظمة',
    webhooksTitle: 'ويب هوك المنظمة',
    paymentsTitle: 'مدفوعات ومرتجعات المنظمة',
    noSiteNotice: 'لا يوجد موقع مرتبط بهذه المنظمة بعد. اربط موقعاً من قسم المواقع لتهيئة هذه الوحدة.',
  },
};

const ALL: Record<Locale, TenancyTranslations> = { fr, en, es, ar };

export function getTenancyTranslations(locale: Locale): TenancyTranslations {
  return ALL[locale] ?? fr;
}
