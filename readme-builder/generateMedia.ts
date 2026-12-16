import { PATHS, listTree, getScriptsByPrefix, claimTestsByPattern } from './utils';
import { i18n, type Lang } from './i18n';
import { ALLOWED_MIME_TYPES, DEFAULT_MAX_SIZE } from '../src/media/types';

// H13 : types acceptés et plafond, lus depuis le code (src/media/types.ts, core/ops/settings.ts).
const TYPES = ALLOWED_MIME_TYPES.map((t) => `\`${t}\``).join(', ');
const MB = DEFAULT_MAX_SIZE / (1024 * 1024);
const LIMITS_DESC: Record<Lang, string> = {
  en: `- Accepted types (checked by magic bytes, SVG sanitised): ${TYPES}\n- Size limit: ${MB} MB by default, configurable per organisation up to 20 MB (Operations → Media), rejected before buffering`,
  fr: `- Types acceptés (contrôlés par octets magiques, SVG assainis) : ${TYPES}\n- Plafond : ${MB} Mo par défaut, réglable par organisation jusqu’à 20 Mo (Exploitation → Médias), refus avant mise en mémoire`,
  ar: `- الأنواع المقبولة (فحص البايتات السحرية، تنقية SVG): ${TYPES}\n- الحد الأقصى: ${MB} ميغابايت افتراضيًا، قابل للضبط لكل منظمة حتى 20 ميغابايت (التشغيل ← الوسائط)، ويُرفض قبل التحميل في الذاكرة`,
  es: `- Tipos aceptados (verificados por bytes mágicos, SVG saneados): ${TYPES}\n- Límite: ${MB} MB por defecto, configurable por organización hasta 20 MB (Operaciones → Medios), rechazo antes de cargar en memoria`,
};

const UPLOAD_DESC: Record<Lang, string> = {
  en: '- Secure upload with MIME type and size validation\n- Image processing with **sharp** (resize, optimisation)\n- Storage in `public/uploads/`\n- Delete and list uploaded files',
  fr: '- Upload sécurisé avec validation du type MIME et de la taille\n- Traitement des images avec **sharp** (resize, optimisation)\n- Stockage dans `public/uploads/`\n- Suppression et liste des fichiers uploadés',
  ar: '- رفع آمن مع التحقق من نوع MIME والحجم\n- معالجة الصور باستخدام **sharp**\n- التخزين في `public/uploads/`\n- حذف وقائمة الملفات المرفوعة',
  es: '- Upload seguro con validación de tipo MIME y tamaño\n- Procesamiento de imágenes con **sharp**\n- Almacenamiento en `public/uploads/`\n- Eliminación y listado de archivos subidos',
};

export async function generateMedia(lang: Lang, assigned: Set<string> = new Set()): Promise<string> {
  const s = i18n.sections;
  const sub = i18n.subsections;

  let out = `## ${s.media[lang]}\n\n`;

  // ── Files ────────────────────────────────────────────────────────────────
  out += `### ${sub.files[lang]}\n\n`;
  out += '```\n';
  const mediaTree = await listTree(PATHS.media);
  if (mediaTree) out += `src/media/\n${mediaTree}`;
  const publicTree = await listTree(PATHS.public, 0, 1);
  if (publicTree) out += `public/\n${publicTree}`;
  out += '```\n\n';

  // ── Upload & Processing ──────────────────────────────────────────────────
  out += `### ${sub.upload[lang]}\n\n${UPLOAD_DESC[lang]}\n${LIMITS_DESC[lang]}\n\n`;

  // Only seed-media is a media-specific command
  const commands = await getScriptsByPrefix(['db:seed-media']);
  if (commands) out += `### ${sub.commands[lang]}\n\n${commands}\n\n`;

  const testFiles = await claimTestsByPattern(['media-list', 'upload-api', 'upload', 'admin-media'], assigned);
  if (testFiles.length > 0) {
    out += `### ${sub.tests[lang]}\n\n`;
    for (const f of testFiles) out += `- \`${f}\`\n`;
    out += '\n';
  }

  return out;
}
