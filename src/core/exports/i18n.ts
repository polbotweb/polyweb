/** Libellés des pages Exports / Imports (fr/en/es/ar). */
const fr = {
  nav: { exports: 'Exports', imports: 'Imports', search: 'Recherche globale' },
  exports: {
    title: 'Exports', intro: 'Exportez vos données en CSV, Excel (XLSX), OpenDocument (ODS), JSON ou NDJSON. Les gros volumes sont préparés en arrière-plan et vous êtes notifié.',
    newExport: 'Nouvel export', dataset: 'Données', format: 'Format', template: 'Modèle', defaultTemplate: 'Toutes les colonnes par défaut', run: 'Exporter',
    pack: 'Plusieurs jeux de données (archive ZIP)', history: 'Historique', none: 'Aucun export pour le moment.', download: 'Télécharger', cancel: 'Annuler', retry: 'Relancer',
    columns: { created: 'Créé le', dataset: 'Données', format: 'Format', status: 'Statut', rows: 'Lignes', size: 'Taille', by: 'Par', actions: 'Actions' },
    status: { queued: 'En attente', running: 'En cours', completed: 'Terminé', failed: 'Échec', cancelled: 'Annulé', expired: 'Expiré' } as Record<string, string>,
    templates: 'Modèles enregistrés', schedules: 'Exports planifiés', noTemplates: 'Aucun modèle enregistré.', noSchedules: 'Aucun export planifié.', delete: 'Supprimer', runNow: 'Lancer maintenant',
    settings: 'Réglages des exports', settingsHint: 'Réglages au format JSON (séparateur, encodage, seuil synchrone, rétention, politique PII…).', save: 'Enregistrer', queued: 'Export lancé : vous serez notifié quand le fichier sera prêt.', saved: 'Enregistré.',
    exportButton: (n: number) => (n > 0 ? `Exporter (${n})` : 'Exporter'), noPermission: 'Aucun export disponible avec vos permissions.',
  },
  imports: {
    title: 'Imports', intro: 'Importez des données de référence (contacts, produits, fournisseurs, catégories, taux…) depuis un fichier CSV, XLSX ou ODS. Chaque import est simulé avant application et peut être annulé.',
    upload: 'Déposer un fichier', dataset: 'Données', file: 'Fichier (CSV, XLSX, ODS — 20 Mo max)', send: 'Envoyer', mapping: 'Correspondance des colonnes', ignore: '— Ignorer —',
    simulate: 'Simuler', apply: 'Appliquer', skipInvalid: 'Ignorer les lignes invalides', approve: 'Approuver', reject: 'Refuser', revert: 'Annuler l’import', cancel: 'Abandonner', report: 'Rapport d’erreurs',
    saveMapping: 'Enregistrer cette correspondance sous', none: 'Aucun import pour le moment.', disabled: 'Les imports sont désactivés pour cet espace.',
    columns: { created: 'Créé le', dataset: 'Données', file: 'Fichier', status: 'Statut', rows: 'Lignes', valid: 'Valides', errors: 'Erreurs', actions: 'Actions' },
    status: { uploaded: 'Déposé', simulated: 'Simulé', pending_approval: 'En attente d’approbation', applying: 'Application en cours', applied: 'Appliqué', failed: 'Échec', reverted: 'Annulé', cancelled: 'Abandonné', rejected: 'Refusé' } as Record<string, string>,
  },
};
type ExportsI18n = typeof fr;
const en: ExportsI18n = {
  nav: { exports: 'Exports', imports: 'Imports', search: 'Global search' },
  exports: {
    title: 'Exports', intro: 'Export your data as CSV, Excel (XLSX), OpenDocument (ODS), JSON or NDJSON. Large exports are prepared in the background and you are notified.',
    newExport: 'New export', dataset: 'Data', format: 'Format', template: 'Template', defaultTemplate: 'All default columns', run: 'Export',
    pack: 'Several datasets (ZIP archive)', history: 'History', none: 'No exports yet.', download: 'Download', cancel: 'Cancel', retry: 'Retry',
    columns: { created: 'Created', dataset: 'Data', format: 'Format', status: 'Status', rows: 'Rows', size: 'Size', by: 'By', actions: 'Actions' },
    status: { queued: 'Queued', running: 'Running', completed: 'Completed', failed: 'Failed', cancelled: 'Cancelled', expired: 'Expired' },
    templates: 'Saved templates', schedules: 'Scheduled exports', noTemplates: 'No saved templates.', noSchedules: 'No scheduled exports.', delete: 'Delete', runNow: 'Run now',
    settings: 'Export settings', settingsHint: 'Settings as JSON (delimiter, encoding, sync threshold, retention, PII policy…).', save: 'Save', queued: 'Export started: you will be notified when the file is ready.', saved: 'Saved.',
    exportButton: (n: number) => (n > 0 ? `Export (${n})` : 'Export'), noPermission: 'No export is available with your permissions.',
  },
  imports: {
    title: 'Imports', intro: 'Import reference data (contacts, products, suppliers, categories, rates…) from a CSV, XLSX or ODS file. Every import is simulated before it is applied and can be reverted.',
    upload: 'Upload a file', dataset: 'Data', file: 'File (CSV, XLSX, ODS — 20 MB max)', send: 'Upload', mapping: 'Column mapping', ignore: '— Ignore —',
    simulate: 'Simulate', apply: 'Apply', skipInvalid: 'Skip invalid rows', approve: 'Approve', reject: 'Reject', revert: 'Revert import', cancel: 'Discard', report: 'Error report',
    saveMapping: 'Save this mapping as', none: 'No imports yet.', disabled: 'Imports are disabled for this workspace.',
    columns: { created: 'Created', dataset: 'Data', file: 'File', status: 'Status', rows: 'Rows', valid: 'Valid', errors: 'Errors', actions: 'Actions' },
    status: { uploaded: 'Uploaded', simulated: 'Simulated', pending_approval: 'Awaiting approval', applying: 'Applying', applied: 'Applied', failed: 'Failed', reverted: 'Reverted', cancelled: 'Discarded', rejected: 'Rejected' },
  },
};
const es: ExportsI18n = {
  nav: { exports: 'Exportaciones', imports: 'Importaciones', search: 'Búsqueda global' },
  exports: {
    title: 'Exportaciones', intro: 'Exporte sus datos en CSV, Excel (XLSX), OpenDocument (ODS), JSON o NDJSON. Los volúmenes grandes se preparan en segundo plano y recibirá una notificación.',
    newExport: 'Nueva exportación', dataset: 'Datos', format: 'Formato', template: 'Plantilla', defaultTemplate: 'Todas las columnas por defecto', run: 'Exportar',
    pack: 'Varios conjuntos de datos (archivo ZIP)', history: 'Historial', none: 'Todavía no hay exportaciones.', download: 'Descargar', cancel: 'Cancelar', retry: 'Reintentar',
    columns: { created: 'Creado', dataset: 'Datos', format: 'Formato', status: 'Estado', rows: 'Filas', size: 'Tamaño', by: 'Por', actions: 'Acciones' },
    status: { queued: 'En cola', running: 'En curso', completed: 'Terminado', failed: 'Error', cancelled: 'Cancelado', expired: 'Caducado' },
    templates: 'Plantillas guardadas', schedules: 'Exportaciones programadas', noTemplates: 'No hay plantillas guardadas.', noSchedules: 'No hay exportaciones programadas.', delete: 'Eliminar', runNow: 'Ejecutar ahora',
    settings: 'Ajustes de exportación', settingsHint: 'Ajustes en JSON (separador, codificación, umbral síncrono, retención, política de datos personales…).', save: 'Guardar', queued: 'Exportación iniciada: recibirá una notificación cuando el archivo esté listo.', saved: 'Guardado.',
    exportButton: (n: number) => (n > 0 ? `Exportar (${n})` : 'Exportar'), noPermission: 'No hay exportaciones disponibles con sus permisos.',
  },
  imports: {
    title: 'Importaciones', intro: 'Importe datos de referencia (contactos, productos, proveedores, categorías, tipos…) desde un archivo CSV, XLSX u ODS. Cada importación se simula antes de aplicarse y puede revertirse.',
    upload: 'Subir un archivo', dataset: 'Datos', file: 'Archivo (CSV, XLSX, ODS — máx. 20 MB)', send: 'Subir', mapping: 'Correspondencia de columnas', ignore: '— Ignorar —',
    simulate: 'Simular', apply: 'Aplicar', skipInvalid: 'Omitir filas no válidas', approve: 'Aprobar', reject: 'Rechazar', revert: 'Revertir importación', cancel: 'Descartar', report: 'Informe de errores',
    saveMapping: 'Guardar esta correspondencia como', none: 'Todavía no hay importaciones.', disabled: 'Las importaciones están desactivadas en este espacio.',
    columns: { created: 'Creado', dataset: 'Datos', file: 'Archivo', status: 'Estado', rows: 'Filas', valid: 'Válidas', errors: 'Errores', actions: 'Acciones' },
    status: { uploaded: 'Subido', simulated: 'Simulado', pending_approval: 'Pendiente de aprobación', applying: 'Aplicando', applied: 'Aplicado', failed: 'Error', reverted: 'Revertido', cancelled: 'Descartado', rejected: 'Rechazado' },
  },
};
const ar: ExportsI18n = {
  nav: { exports: 'التصدير', imports: 'الاستيراد', search: 'البحث الشامل' },
  exports: {
    title: 'التصدير', intro: 'صدّر بياناتك بصيغة CSV أو Excel ‏(XLSX) أو OpenDocument ‏(ODS) أو JSON أو NDJSON. تُحضَّر الكميات الكبيرة في الخلفية وتصلك إشعارات.',
    newExport: 'تصدير جديد', dataset: 'البيانات', format: 'الصيغة', template: 'القالب', defaultTemplate: 'كل الأعمدة الافتراضية', run: 'تصدير',
    pack: 'عدة مجموعات بيانات (أرشيف ZIP)', history: 'السجل', none: 'لا توجد عمليات تصدير بعد.', download: 'تنزيل', cancel: 'إلغاء', retry: 'إعادة المحاولة',
    columns: { created: 'تاريخ الإنشاء', dataset: 'البيانات', format: 'الصيغة', status: 'الحالة', rows: 'الصفوف', size: 'الحجم', by: 'بواسطة', actions: 'الإجراءات' },
    status: { queued: 'في الانتظار', running: 'قيد التنفيذ', completed: 'مكتمل', failed: 'فشل', cancelled: 'ملغى', expired: 'منتهي الصلاحية' },
    templates: 'القوالب المحفوظة', schedules: 'عمليات التصدير المجدولة', noTemplates: 'لا توجد قوالب محفوظة.', noSchedules: 'لا توجد عمليات تصدير مجدولة.', delete: 'حذف', runNow: 'تشغيل الآن',
    settings: 'إعدادات التصدير', settingsHint: 'الإعدادات بصيغة JSON (الفاصل، الترميز، حد التصدير المتزامن، مدة الاحتفاظ، سياسة البيانات الشخصية…).', save: 'حفظ', queued: 'بدأ التصدير: ستصلك إشعارات عندما يصبح الملف جاهزًا.', saved: 'تم الحفظ.',
    exportButton: (n: number) => (n > 0 ? `تصدير (${n})` : 'تصدير'), noPermission: 'لا يتوفر أي تصدير بصلاحياتك.',
  },
  imports: {
    title: 'الاستيراد', intro: 'استورد البيانات المرجعية (جهات الاتصال، المنتجات، الموردين، الفئات، النسب…) من ملف CSV أو XLSX أو ODS. تتم محاكاة كل استيراد قبل تطبيقه ويمكن التراجع عنه.',
    upload: 'رفع ملف', dataset: 'البيانات', file: 'الملف (CSV، XLSX، ODS — 20 ميغابايت كحد أقصى)', send: 'رفع', mapping: 'مطابقة الأعمدة', ignore: '— تجاهل —',
    simulate: 'محاكاة', apply: 'تطبيق', skipInvalid: 'تجاهل الصفوف غير الصالحة', approve: 'موافقة', reject: 'رفض', revert: 'التراجع عن الاستيراد', cancel: 'إلغاء', report: 'تقرير الأخطاء',
    saveMapping: 'حفظ هذه المطابقة باسم', none: 'لا توجد عمليات استيراد بعد.', disabled: 'الاستيراد معطّل في هذه المساحة.',
    columns: { created: 'تاريخ الإنشاء', dataset: 'البيانات', file: 'الملف', status: 'الحالة', rows: 'الصفوف', valid: 'صالحة', errors: 'الأخطاء', actions: 'الإجراءات' },
    status: { uploaded: 'مرفوع', simulated: 'تمت المحاكاة', pending_approval: 'بانتظار الموافقة', applying: 'قيد التطبيق', applied: 'مطبّق', failed: 'فشل', reverted: 'تم التراجع', cancelled: 'ملغى', rejected: 'مرفوض' },
  },
};
const ALL: Record<string, ExportsI18n> = { fr, en, es, ar };
export const exportsI18n = (locale: string): ExportsI18n => ALL[locale] ?? fr;
export type { ExportsI18n };
