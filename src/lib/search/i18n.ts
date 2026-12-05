/** Libellés de la recherche publique et de la palette admin (fr/en/es/ar). */
export const SEARCH_I18N = {
  fr: {
    title: 'Recherche', placeholder: 'Rechercher sur le site…', submit: 'Rechercher', results: (n: number) => (n === 0 ? 'Aucun résultat' : n === 1 ? '1 résultat' : `${n} résultats`),
    noResults: 'Aucun résultat. Vérifiez l’orthographe ou essayez un terme plus général.', tooShort: 'Saisissez au moins 2 caractères.', all: 'Tout', previous: 'Précédent', next: 'Suivant',
    page: (p: number, n: number) => `Page ${p} sur ${n}`, kinds: { content: 'Contenus', blog_post: 'Articles', service: 'Services', page: 'Pages' } as Record<string, string>, suggestions: 'Suggestions',
    palette: { open: 'Recherche globale', placeholder: 'Rechercher partout… (Ctrl K)', empty: 'Aucun résultat', hint: '↑↓ pour naviguer, Entrée pour ouvrir, Échap pour fermer', all: 'Voir tous les résultats', loading: 'Recherche…', actions: 'Actions', pinned: 'Épinglé' },
    admin: { title: 'Recherche globale', filters: 'Filtres', entity: 'Type', status: 'Statut', from: 'Du', to: 'Au', apply: 'Appliquer', reset: 'Réinitialiser', took: (ms: number) => `${ms} ms` },
  },
  en: {
    title: 'Search', placeholder: 'Search the site…', submit: 'Search', results: (n: number) => (n === 0 ? 'No results' : n === 1 ? '1 result' : `${n} results`),
    noResults: 'No results. Check the spelling or try a broader term.', tooShort: 'Type at least 2 characters.', all: 'All', previous: 'Previous', next: 'Next',
    page: (p: number, n: number) => `Page ${p} of ${n}`, kinds: { content: 'Content', blog_post: 'Posts', service: 'Services', page: 'Pages' } as Record<string, string>, suggestions: 'Suggestions',
    palette: { open: 'Global search', placeholder: 'Search everything… (Ctrl K)', empty: 'No results', hint: '↑↓ to navigate, Enter to open, Esc to close', all: 'See all results', loading: 'Searching…', actions: 'Actions', pinned: 'Pinned' },
    admin: { title: 'Global search', filters: 'Filters', entity: 'Type', status: 'Status', from: 'From', to: 'To', apply: 'Apply', reset: 'Reset', took: (ms: number) => `${ms} ms` },
  },
  es: {
    title: 'Búsqueda', placeholder: 'Buscar en el sitio…', submit: 'Buscar', results: (n: number) => (n === 0 ? 'Sin resultados' : n === 1 ? '1 resultado' : `${n} resultados`),
    noResults: 'Sin resultados. Revise la ortografía o pruebe un término más general.', tooShort: 'Escriba al menos 2 caracteres.', all: 'Todo', previous: 'Anterior', next: 'Siguiente',
    page: (p: number, n: number) => `Página ${p} de ${n}`, kinds: { content: 'Contenidos', blog_post: 'Artículos', service: 'Servicios', page: 'Páginas' } as Record<string, string>, suggestions: 'Sugerencias',
    palette: { open: 'Búsqueda global', placeholder: 'Buscar en todo… (Ctrl K)', empty: 'Sin resultados', hint: '↑↓ para navegar, Intro para abrir, Esc para cerrar', all: 'Ver todos los resultados', loading: 'Buscando…', actions: 'Acciones', pinned: 'Fijado' },
    admin: { title: 'Búsqueda global', filters: 'Filtros', entity: 'Tipo', status: 'Estado', from: 'Desde', to: 'Hasta', apply: 'Aplicar', reset: 'Restablecer', took: (ms: number) => `${ms} ms` },
  },
  ar: {
    title: 'البحث', placeholder: 'ابحث في الموقع…', submit: 'بحث', results: (n: number) => (n === 0 ? 'لا توجد نتائج' : n === 1 ? 'نتيجة واحدة' : `${n} نتيجة`),
    noResults: 'لا توجد نتائج. تحقق من الإملاء أو جرّب كلمة أعم.', tooShort: 'اكتب حرفين على الأقل.', all: 'الكل', previous: 'السابق', next: 'التالي',
    page: (p: number, n: number) => `الصفحة ${p} من ${n}`, kinds: { content: 'المحتوى', blog_post: 'المقالات', service: 'الخدمات', page: 'الصفحات' } as Record<string, string>, suggestions: 'اقتراحات',
    palette: { open: 'البحث الشامل', placeholder: 'ابحث في كل شيء… (Ctrl K)', empty: 'لا توجد نتائج', hint: '↑↓ للتنقل، Enter للفتح، Esc للإغلاق', all: 'عرض كل النتائج', loading: 'جارٍ البحث…', actions: 'الإجراءات', pinned: 'مثبّت' },
    admin: { title: 'البحث الشامل', filters: 'عوامل التصفية', entity: 'النوع', status: 'الحالة', from: 'من', to: 'إلى', apply: 'تطبيق', reset: 'إعادة تعيين', took: (ms: number) => `${ms} مللي ثانية` },
  },
} as const;
export type SearchI18n = (typeof SEARCH_I18N)['fr'];
export const searchI18n = (locale: string): SearchI18n => (SEARCH_I18N as unknown as Record<string, SearchI18n>)[locale] ?? SEARCH_I18N.fr;
