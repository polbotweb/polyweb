/**
 * Traductions 4 langues (fr / en / es / ar) de la Phase 0B :
 * équipes, staff, rôles métier pré-packagés, profil légal, CMS multi-org et rétractation 1 clic.
 */
import type { Locale } from '@/i18n/config';
import type { BusinessRoleSector } from './business-roles';
import type { StaffEmploymentType, StaffStatus, StaffVisibility } from './staff.schema';
import type { OperationNature, VatRegime } from './legal.schema';

export interface Phase0BTranslations {
  readonly nav: {
    readonly teams: string;
    readonly staff: string;
    readonly legal: string;
    readonly cms: string;
    readonly withdrawals: string;
    readonly publicSite: string;
  };
  readonly teams: {
    readonly title: string;
    readonly subtitle: string;
    readonly createTitle: string;
    readonly name: string;
    readonly description: string;
    readonly color: string;
    readonly create: string;
    readonly delete: string;
    readonly members: string;
    readonly assignMember: string;
    readonly roleLead: string;
    readonly roleMember: string;
    readonly add: string;
    readonly remove: string;
    readonly empty: string;
  };
  readonly staff: {
    readonly title: string;
    readonly subtitle: string;
    readonly formTitle: string;
    readonly member: string;
    readonly jobTitle: string;
    readonly department: string;
    readonly employeeNumber: string;
    readonly employmentType: string;
    readonly contractReference: string;
    readonly hourlyCost: string;
    readonly billableRate: string;
    readonly weeklyHours: string;
    readonly visibility: string;
    readonly status: string;
    readonly phone: string;
    readonly bio: string;
    readonly save: string;
    readonly delete: string;
    readonly empty: string;
    readonly employmentTypes: Record<StaffEmploymentType, string>;
    readonly statuses: Record<StaffStatus, string>;
    readonly visibilities: Record<StaffVisibility, string>;
  };
  readonly rolePresets: {
    readonly title: string;
    readonly subtitle: string;
    readonly installPreset: string;
    readonly installSectorPack: string;
    readonly installed: string;
    readonly sectors: Record<BusinessRoleSector, string>;
  };
  readonly legal: {
    readonly title: string;
    readonly subtitle: string;
    readonly identitySection: string;
    readonly fiscalSection: string;
    readonly lcenSection: string;
    readonly legalName: string;
    readonly tradeName: string;
    readonly legalForm: string;
    readonly shareCapitalText: string;
    readonly siren: string;
    readonly siret: string;
    readonly vatNumber: string;
    readonly vatRegime: string;
    readonly vatOnDebits: string;
    readonly defaultOperationNature: string;
    readonly rcsNumber: string;
    readonly rcsCity: string;
    readonly rmNumber: string;
    readonly apeCode: string;
    readonly address: string;
    readonly postcode: string;
    readonly city: string;
    readonly email: string;
    readonly phone: string;
    readonly publicationDirector: string;
    readonly hostName: string;
    readonly hostAddress: string;
    readonly mediatorName: string;
    readonly mediatorWebsite: string;
    readonly dpoName: string;
    readonly dpoEmail: string;
    readonly bankIban: string;
    readonly bankBic: string;
    readonly save: string;
    readonly saved: string;
    readonly generatePages: string;
    readonly pagesGenerated: string;
    readonly vatRegimes: Record<VatRegime, string>;
    readonly operationNatures: Record<OperationNature, string>;
  };
  readonly cms: {
    readonly title: string;
    readonly subtitle: string;
    readonly viewPublicSite: string;
    readonly siteSettingsTitle: string;
    readonly siteName: string;
    readonly siteSlogan: string;
    readonly siteDescription: string;
    readonly themeTitle: string;
    readonly primaryColor: string;
    readonly secondaryColor: string;
    readonly accentColor: string;
    readonly consentTitle: string;
    readonly bannerTitle: string;
    readonly bannerDescription: string;
    readonly navTitle: string;
    readonly navMenu: string;
    readonly navLabel: string;
    readonly navUrl: string;
    readonly pagesTitle: string;
    readonly pageSlug: string;
    readonly pageTitle: string;
    readonly pageBody: string;
    readonly save: string;
    readonly add: string;
    readonly emptyPages: string;
  };
  readonly withdrawal: {
    readonly footerLink: string;
    readonly title: string;
    readonly subtitle: string;
    readonly legalNotice: string;
    readonly yourContracts: string;
    readonly confirmButton: string;
    readonly confirmStep: string;
    readonly reasonPlaceholder: string;
    readonly daysLeft: string;
    readonly manualFormTitle: string;
    readonly targetType: string;
    readonly targetOrder: string;
    readonly targetSubscription: string;
    readonly targetId: string;
    readonly email: string;
    readonly receiptTitle: string;
    readonly receiptRef: string;
    readonly receiptNotice: string;
    readonly adminTitle: string;
    readonly adminSubtitle: string;
    readonly empty: string;
    readonly markProcessed: string;
  };
}

const FR: Phase0BTranslations = {
  nav: {
    teams: 'Equipes',
    staff: 'Employes / Staff',
    legal: 'Profil legal',
    cms: 'Site & CMS',
    withdrawals: 'Retractations',
    publicSite: 'Voir le site public',
  },
  teams: {
    title: 'Equipes et services',
    subtitle: 'Organisez vos collaborateurs par equipe ou service interne.',
    createTitle: 'Nouvelle equipe',
    name: 'Nom de l equipe',
    description: 'Description',
    color: 'Couleur',
    create: 'Creer l equipe',
    delete: 'Supprimer',
    members: 'Membres',
    assignMember: 'Affecter un membre',
    roleLead: 'Responsable',
    roleMember: 'Membre',
    add: 'Affecter',
    remove: 'Retirer',
    empty: 'Aucune equipe creee pour cette organisation.',
  },
  staff: {
    title: 'Employes et collaborateurs',
    subtitle: 'Repertoire du personnel de l organisation (separe des comptes clients).',
    formTitle: 'Creer ou modifier un profil collaborateur',
    member: 'Membre de l organisation',
    jobTitle: 'Intitule du poste',
    department: 'Service / Departement',
    employeeNumber: 'Matricule',
    employmentType: 'Type de contrat',
    contractReference: 'Reference contrat',
    hourlyCost: 'Cout horaire (centimes)',
    billableRate: 'Taux facturable (centimes)',
    weeklyHours: 'Capacite hebdomadaire (minutes)',
    visibility: 'Visibilite',
    status: 'Statut',
    phone: 'Telephone professionnel',
    bio: 'Presentation',
    save: 'Enregistrer le profil',
    delete: 'Supprimer',
    empty: 'Aucun profil collaborateur enregistre.',
    employmentTypes: {
      cdi: 'CDI',
      cdd: 'CDD',
      freelance: 'Independant / Freelance',
      intern: 'Stagiaire',
      volunteer: 'Benevole',
      elected: 'Elu',
      owner: 'Dirigeant / Gerant',
    },
    statuses: { active: 'Actif', on_leave: 'En conge', offboarded: 'Sorti' },
    visibilities: { public: 'Public (site)', org_only: 'Interne organisation', managers_only: 'Managers uniquement' },
  },
  rolePresets: {
    title: 'Roles metier pre-packages',
    subtitle: 'Installez en 1 clic des roles adaptes a votre secteur puis personnalisez-les librement.',
    installPreset: 'Installer ce role',
    installSectorPack: 'Installer le pack secteur',
    installed: 'Role installe',
    sectors: {
      commerce: 'Commerce & Boutique',
      mairie: 'Mairie & Collectivite',
      association: 'Association',
      artisan: 'Artisan & Producteur',
      general: 'Fonctions transverses',
    },
  },
  legal: {
    title: 'Profil legal de l organisation',
    subtitle: 'Identite juridique alimentant vos pages legales (LCEN) et vos factures B2B 2026 / Factur-X.',
    identitySection: 'Identite juridique et siege',
    fiscalSection: 'Fiscalite et mentions factures B2B 2026',
    lcenSection: 'Publication, hebergement, mediation et RGPD',
    legalName: 'Raison sociale',
    tradeName: 'Nom commercial',
    legalForm: 'Forme juridique',
    shareCapitalText: 'Capital social',
    siren: 'SIREN (9 chiffres)',
    siret: 'SIRET (14 chiffres)',
    vatNumber: 'TVA intracommunautaire',
    vatRegime: 'Regime TVA',
    vatOnDebits: 'Option pour le paiement de la TVA d apres les debits (mention 2026)',
    defaultOperationNature: 'Nature par defaut des operations',
    rcsNumber: 'Numero RCS',
    rcsCity: 'Ville RCS',
    rmNumber: 'Repertoire des Metiers (RM)',
    apeCode: 'Code APE / NAF',
    address: 'Adresse du siege',
    postcode: 'Code postal',
    city: 'Ville',
    email: 'E-mail officiel',
    phone: 'Telephone',
    publicationDirector: 'Directeur de publication',
    hostName: 'Hebergeur',
    hostAddress: 'Adresse hebergeur',
    mediatorName: 'Mediateur de la consommation (art. L. 612-1)',
    mediatorWebsite: 'Site du mediateur',
    dpoName: 'Referent RGPD / DPO',
    dpoEmail: 'E-mail DPO',
    bankIban: 'IBAN par defaut (factures)',
    bankBic: 'BIC',
    save: 'Enregistrer le profil legal',
    saved: 'Profil legal enregistre',
    generatePages: 'Generer les 4 pages legales en 1 clic',
    pagesGenerated: 'Pages legales generees et publiees',
    vatRegimes: {
      normal: 'Reel normal',
      simplified: 'Reel simplifie',
      franchise_293b: 'Franchise en base (art. 293 B CGI)',
      exempt: 'Exonere / Hors champ',
    },
    operationNatures: {
      goods: 'Livraison de biens',
      services: 'Prestation de services',
      mixed: 'Mixte (biens et services)',
    },
  },
  cms: {
    title: 'Site public et CMS de l organisation',
    subtitle: 'Gerez votre identite publique, theme, navigation, cookies et pages en toute autonomie.',
    viewPublicSite: 'Ouvrir le site public',
    siteSettingsTitle: 'Identite du site',
    siteName: 'Nom du site',
    siteSlogan: 'Slogan',
    siteDescription: 'Description',
    themeTitle: 'Theme visuel',
    primaryColor: 'Couleur principale',
    secondaryColor: 'Couleur secondaire',
    accentColor: 'Couleur d accent',
    consentTitle: 'Banniere cookies (RGPD)',
    bannerTitle: 'Titre de la banniere',
    bannerDescription: 'Message de consentement',
    navTitle: 'Navigation publique',
    navMenu: 'Menu',
    navLabel: 'Libelle du lien',
    navUrl: 'URL',
    pagesTitle: 'Pages de l organisation',
    pageSlug: 'Slug',
    pageTitle: 'Titre de la page',
    pageBody: 'Contenu',
    save: 'Enregistrer',
    add: 'Ajouter',
    emptyPages: 'Aucune page publiee pour cette organisation.',
  },
  withdrawal: {
    footerLink: 'Exercer mon droit de retractation',
    title: 'Droit de retractation en 1 clic',
    subtitle: 'Exercez votre droit legal de retractation de 14 jours en ligne avec accuse de reception immediat sur support durable.',
    legalNotice: 'Conformite Directive UE 2023/2673 et art. L. 221-21 du Code de la consommation (obligatoire depuis le 19 juin 2026).',
    yourContracts: 'Vos commandes et abonnements eligibles',
    confirmButton: 'Me retracter en 1 clic',
    confirmStep: 'Confirmer la retractation',
    reasonPlaceholder: 'Motif facultatif (aucune justification requise par la loi)',
    daysLeft: 'jours restants',
    manualFormTitle: 'Retractation par numero de contrat / commande',
    targetType: 'Type de contrat',
    targetOrder: 'Commande boutique',
    targetSubscription: 'Abonnement',
    targetId: 'Identifiant commande ou abonnement',
    email: 'Adresse e-mail de la commande',
    receiptTitle: 'Accuse de reception de retractation (support durable)',
    receiptRef: 'Reference officielle',
    receiptNotice: 'Votre retractation est enregistree et horodatee. Conservez cette reference.',
    adminTitle: 'Demandes de retractation (1 clic)',
    adminSubtitle: 'Suivi legal des retractations consommateurs de l organisation.',
    empty: 'Aucune demande de retractation enregistree.',
    markProcessed: 'Marquer traitee',
  },
};

const EN: Phase0BTranslations = {
  nav: {
    teams: 'Teams',
    staff: 'Staff / Employees',
    legal: 'Legal profile',
    cms: 'Public site & CMS',
    withdrawals: 'Withdrawals',
    publicSite: 'View public site',
  },
  teams: {
    title: 'Teams & departments',
    subtitle: 'Organize your staff into internal teams and departments.',
    createTitle: 'New team',
    name: 'Team name',
    description: 'Description',
    color: 'Color',
    create: 'Create team',
    delete: 'Delete',
    members: 'Members',
    assignMember: 'Assign a member',
    roleLead: 'Lead',
    roleMember: 'Member',
    add: 'Assign',
    remove: 'Remove',
    empty: 'No teams created yet for this organization.',
  },
  staff: {
    title: 'Staff & employees',
    subtitle: 'Organization staff directory (strictly separated from customer accounts).',
    formTitle: 'Create or update staff profile',
    member: 'Organization member',
    jobTitle: 'Job title',
    department: 'Department',
    employeeNumber: 'Employee ID',
    employmentType: 'Contract type',
    contractReference: 'Contract reference',
    hourlyCost: 'Hourly cost (minor units)',
    billableRate: 'Billable rate (minor units)',
    weeklyHours: 'Weekly capacity (minutes)',
    visibility: 'Visibility',
    status: 'Status',
    phone: 'Work phone',
    bio: 'Bio',
    save: 'Save profile',
    delete: 'Delete',
    empty: 'No staff profiles yet.',
    employmentTypes: {
      cdi: 'Permanent (CDI)',
      cdd: 'Fixed-term (CDD)',
      freelance: 'Freelance',
      intern: 'Intern',
      volunteer: 'Volunteer',
      elected: 'Elected official',
      owner: 'Owner / Director',
    },
    statuses: { active: 'Active', on_leave: 'On leave', offboarded: 'Offboarded' },
    visibilities: { public: 'Public (website)', org_only: 'Internal organization', managers_only: 'Managers only' },
  },
  rolePresets: {
    title: 'Pre-packaged business roles',
    subtitle: 'Install sector-tailored roles in 1 click and customize their permissions freely.',
    installPreset: 'Install role',
    installSectorPack: 'Install sector pack',
    installed: 'Role installed',
    sectors: {
      commerce: 'Retail & E-commerce',
      mairie: 'City Hall & Public Sector',
      association: 'Association / Non-profit',
      artisan: 'Artisan & Producer',
      general: 'Cross-functional',
    },
  },
  legal: {
    title: 'Organization legal profile',
    subtitle: 'Legal identity feeding your legal pages (LCEN) and 2026 B2B / Factur-X invoices.',
    identitySection: 'Legal identity & headquarters',
    fiscalSection: 'Tax & 2026 B2B invoice mentions',
    lcenSection: 'Publication, hosting, mediation & GDPR',
    legalName: 'Legal name',
    tradeName: 'Trade name',
    legalForm: 'Legal form',
    shareCapitalText: 'Share capital',
    siren: 'SIREN (9 digits)',
    siret: 'SIRET (14 digits)',
    vatNumber: 'EU VAT number',
    vatRegime: 'VAT regime',
    vatOnDebits: 'VAT accounted for on debits (2026 mandatory mention)',
    defaultOperationNature: 'Default nature of operations',
    rcsNumber: 'RCS number',
    rcsCity: 'RCS city',
    rmNumber: 'Crafts register (RM)',
    apeCode: 'APE / NAF code',
    address: 'Headquarters address',
    postcode: 'Postal code',
    city: 'City',
    email: 'Official email',
    phone: 'Phone',
    publicationDirector: 'Publication director',
    hostName: 'Web host',
    hostAddress: 'Host address',
    mediatorName: 'Consumer mediator (art. L. 612-1)',
    mediatorWebsite: 'Mediator website',
    dpoName: 'DPO / GDPR contact',
    dpoEmail: 'DPO email',
    bankIban: 'Default IBAN (invoices)',
    bankBic: 'BIC',
    save: 'Save legal profile',
    saved: 'Legal profile saved',
    generatePages: 'Generate 4 legal pages in 1 click',
    pagesGenerated: 'Legal pages generated and published',
    vatRegimes: {
      normal: 'Standard regime',
      simplified: 'Simplified regime',
      franchise_293b: 'VAT exempt (art. 293 B CGI)',
      exempt: 'Exempt / Out of scope',
    },
    operationNatures: {
      goods: 'Supply of goods',
      services: 'Supply of services',
      mixed: 'Mixed (goods & services)',
    },
  },
  cms: {
    title: 'Organization public site & CMS',
    subtitle: 'Manage your public branding, theme, navigation, cookie banner, and pages independently.',
    viewPublicSite: 'Open public site',
    siteSettingsTitle: 'Site identity',
    siteName: 'Site name',
    siteSlogan: 'Slogan',
    siteDescription: 'Description',
    themeTitle: 'Visual theme',
    primaryColor: 'Primary color',
    secondaryColor: 'Secondary color',
    accentColor: 'Accent color',
    consentTitle: 'Cookie consent banner (GDPR)',
    bannerTitle: 'Banner title',
    bannerDescription: 'Consent message',
    navTitle: 'Public navigation',
    navMenu: 'Menu',
    navLabel: 'Link label',
    navUrl: 'URL',
    pagesTitle: 'Organization pages',
    pageSlug: 'Slug',
    pageTitle: 'Page title',
    pageBody: 'Content',
    save: 'Save',
    add: 'Add',
    emptyPages: 'No published pages yet for this organization.',
  },
  withdrawal: {
    footerLink: 'Exercise right of withdrawal',
    title: '1-click right of withdrawal',
    subtitle: 'Exercise your 14-day statutory right of withdrawal online with immediate durable confirmation.',
    legalNotice: 'EU Directive 2023/2673 & French Consumer Code art. L. 221-21 (mandatory since June 19, 2026).',
    yourContracts: 'Your eligible orders & subscriptions',
    confirmButton: 'Withdraw in 1 click',
    confirmStep: 'Confirm withdrawal',
    reasonPlaceholder: 'Optional reason (not required by law)',
    daysLeft: 'days left',
    manualFormTitle: 'Withdraw by order / subscription ID',
    targetType: 'Contract type',
    targetOrder: 'Shop order',
    targetSubscription: 'Subscription',
    targetId: 'Order or subscription ID',
    email: 'Order email address',
    receiptTitle: 'Withdrawal confirmation receipt (durable medium)',
    receiptRef: 'Official reference',
    receiptNotice: 'Your withdrawal has been recorded and timestamped. Please keep this reference.',
    adminTitle: '1-click withdrawal requests',
    adminSubtitle: 'Statutory consumer withdrawal tracking for this organization.',
    empty: 'No withdrawal requests recorded.',
    markProcessed: 'Mark processed',
  },
};

const ES: Phase0BTranslations = {
  ...EN,
  nav: {
    teams: 'Equipos',
    staff: 'Personal / Empleados',
    legal: 'Perfil legal',
    cms: 'Sitio publico y CMS',
    withdrawals: 'Desistimientos',
    publicSite: 'Ver sitio publico',
  },
  teams: {
    ...EN.teams,
    title: 'Equipos y departamentos',
    subtitle: 'Organiza a tu personal en equipos o servicios internos.',
    createTitle: 'Nuevo equipo',
    name: 'Nombre del equipo',
    create: 'Crear equipo',
    delete: 'Eliminar',
    members: 'Miembros',
    assignMember: 'Asignar miembro',
    add: 'Asignar',
    remove: 'Quitar',
    empty: 'No hay equipos creados para esta organizacion.',
  },
  staff: {
    ...EN.staff,
    title: 'Empleados y personal',
    subtitle: 'Directorio de personal de la organizacion (separado de clientes).',
    save: 'Guardar perfil',
    empty: 'No hay perfiles de personal registrados.',
  },
  rolePresets: {
    ...EN.rolePresets,
    title: 'Roles de negocio preconfigurados',
    subtitle: 'Instala en 1 clic roles adaptados a tu sector y personalizalos.',
    installPreset: 'Instalar rol',
    installSectorPack: 'Instalar paquete sectorial',
    installed: 'Rol instalado',
  },
  legal: {
    ...EN.legal,
    title: 'Perfil legal de la organizacion',
    save: 'Guardar perfil legal',
    generatePages: 'Generar 4 paginas legales en 1 clic',
  },
  cms: {
    ...EN.cms,
    title: 'Sitio publico y CMS de la organizacion',
    viewPublicSite: 'Abrir sitio publico',
    save: 'Guardar',
  },
  withdrawal: {
    ...EN.withdrawal,
    footerLink: 'Ejercer derecho de desistimiento',
    title: 'Derecho de desistimiento en 1 clic',
    confirmButton: 'Desistir en 1 clic',
    confirmStep: 'Confirmar desistimiento',
    adminTitle: 'Solicitudes de desistimiento (1 clic)',
  },
};

const AR: Phase0BTranslations = {
  ...EN,
  nav: {
    teams: 'الفرق',
    staff: 'الموظفون',
    legal: 'الملف القانوني',
    cms: 'الموقع العام و CMS',
    withdrawals: 'طلبات الانسحاب',
    publicSite: 'عرض الموقع العام',
  },
  teams: {
    ...EN.teams,
    title: 'الفرق والأقسام',
    subtitle: 'نظم موظفيك في فرق أو أقسام داخلية.',
    createTitle: 'فريق جديد',
    name: 'اسم الفريق',
    create: 'إنشاء فريق',
    delete: 'حذف',
    members: 'الأعضاء',
    assignMember: 'تعيين عضو',
    add: 'تعيين',
    remove: 'إزالة',
    empty: 'لا توجد فرق لهذه المنظمة بعد.',
  },
  staff: {
    ...EN.staff,
    title: 'الموظفون والمتعاونون',
    subtitle: 'دليل موظفي المنظمة (منفصل عن حسابات العملاء).',
    save: 'حفظ الملف',
    empty: 'لا توجد ملفات موظفين مسجلة.',
  },
  rolePresets: {
    ...EN.rolePresets,
    title: 'أدوار العمل الجاهزة',
    subtitle: 'ثبّت أدواراً مخصصة لقطاعك بنقرة واحدة وعدّلها بحرية.',
    installPreset: 'تثبيت الدور',
    installSectorPack: 'تثبيت حزمة القطاع',
    installed: 'تم التثبيت',
  },
  legal: {
    ...EN.legal,
    title: 'الملف القانوني للمنظمة',
    save: 'حفظ الملف القانوني',
    generatePages: 'إنشاء 4 صفحات قانونية بنقرة واحدة',
  },
  cms: {
    ...EN.cms,
    title: 'الموقع العام ونظام المحتوى للمنظمة',
    viewPublicSite: 'فتح الموقع العام',
    save: 'حفظ',
  },
  withdrawal: {
    ...EN.withdrawal,
    footerLink: 'ممارسة حق الانسحاب',
    title: 'حق الانسحاب بنقرة واحدة',
    confirmButton: 'الانسحاب بنقرة واحدة',
    confirmStep: 'تأكيد الانسحاب',
    adminTitle: 'طلبات الانسحاب بنقرة واحدة',
  },
};

const DICT: Record<Locale, Phase0BTranslations> = { fr: FR, en: EN, es: ES, ar: AR };

export function getPhase0BTranslations(locale: Locale): Phase0BTranslations {
  return DICT[locale] ?? FR;
}
