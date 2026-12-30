/** Illustrations temporaires pour les médias de démonstration absents du dépôt. */
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { Effect } from 'effect';

const MEDIA = [
  { name: 'annecy-canaux.jpg', sky: '#f6d7a7', water: '#4f8f9d', warm: true },
  { name: 'annecy-lac.jpg', sky: '#a9d8f2', water: '#278ba9', warm: false },
  { name: 'mairie-annecy-canaux.jpg', sky: '#f6d7a7', water: '#4f8f9d', warm: true },
  { name: 'mairie-annecy-lac.jpg', sky: '#a9d8f2', water: '#278ba9', warm: false },
] as const;

function illustration(sky: string, water: string, warm: boolean): Buffer {
  const houses = warm ? Array.from({ length: 8 }, (_, i) => {
    const x = 80 + i * 145;
    const h = 150 + (i % 3) * 45;
    const colors = ['#e8c49a', '#d99b76', '#f0dfbd', '#c98769'];
    return '<g><rect x="' + x + '" y="' + (520 - h) + '" width="120" height="' + h + '" fill="' + colors[i % colors.length] + '"/><path d="M' + (x - 12) + ' ' + (520 - h) + 'l72-65 72 65z" fill="#855b4b"/><rect x="' + (x + 22) + '" y="' + (550 - h) + '" width="25" height="42" fill="#596f70"/><rect x="' + (x + 73) + '" y="' + (550 - h) + '" width="25" height="42" fill="#596f70"/></g>';
  }).join('') : '';
  return Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="' + sky + '"/><stop offset="1" stop-color="#f5f3e8"/></linearGradient></defs><rect width="1200" height="800" fill="url(#s)"/><circle cx="920" cy="150" r="70" fill="#fff7d6"/><path d="M0 430L180 230l130 130 200-230 180 220 160-170 180 180 170-100v270H0z" fill="#78969a"/><path d="M510 130l70 90-55-20-35 25-35-15zM180 230l45 45-45-10-35 20z" fill="#f4f4ed"/><path d="M0 440q250-160 520-20t680-40v180H0z" fill="#507c70"/>' + houses + '<rect y="510" width="1200" height="290" fill="' + water + '"/><g stroke="#b9e0df" stroke-width="5" opacity=".55" stroke-linecap="round"><path d="M100 580h240M480 620h310M880 560h200M220 700h350M750 730h300M30 760h120"/></g><path d="M650 650h170l-35 35H690z" fill="#6f5141"/><path d="M730 530v115h-100z" fill="#fffaf0"/><path d="M743 555v90h80z" fill="#f1dfb8"/></svg>');
}

/** Ne remplace jamais un fichier existant ; supprime uniquement les fichiers créés ici. */
export const prepareDemoMedia = (root: string, external: boolean) => Effect.gen(function* () {
  const created: string[] = [];
  const cleanup = () => {
    for (const file of created.splice(0)) rmSync(file, { force: true });
  };
  if (external) return { refresh: () => Effect.void, cleanup };
  const targets = ['public', 'dist/client'];
  const refresh = () => Effect.tryPromise({
    try: async () => {
      try {
        for (const media of MEDIA) {
          for (const target of targets) {
            const file = join(root, target, 'uploads', 'media', 'demo', media.name);
            if (existsSync(file)) continue;
            const source = join(root, 'public', 'uploads', 'media', 'demo', media.name);
            mkdirSync(dirname(file), { recursive: true });
            if (target !== 'public' && existsSync(source)) {
              await sharp(source).jpeg({ quality: 85 }).toFile(file);
            } else {
              await sharp(illustration(media.sky, media.water, media.warm)).jpeg({ quality: 85 }).toFile(file);
            }
            created.push(file);
          }
        }
      } catch (error) {
        cleanup();
        throw error;
      }
    },
    catch: (cause) => cause,
  });
  yield* refresh();
  return { refresh, cleanup };
});
