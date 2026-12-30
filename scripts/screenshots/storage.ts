/** Publication atomique par fichier : la galerie existante reste intacte pendant les captures. */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Effect } from 'effect';
import type { ScreenshotModule } from './manifest';
import { renderIndex, type CaptureResult } from './render';

export function writeStable(file: string, content: Buffer | string): void {
  const next = typeof content === 'string' ? Buffer.from(content) : content;
  if (existsSync(file) && readFileSync(file).equals(next)) return;
  mkdirSync(dirname(file), { recursive: true });
  const temp = file + '.tmp';
  try {
    writeFileSync(temp, next);
    renameSync(temp, file);
  } finally {
    rmSync(temp, { force: true });
  }
}

interface PreviousIndex {
  modules: {
    module: string;
    label: string;
    pages: {
      id: string; label: string; route: string;
      area: CaptureResult['page']['area'];
      profile: CaptureResult['page']['profile'];
      status: CaptureResult['status'];
      file: string | null;
      reason?: string;
    }[];
  }[];
}

export function mergePrevious(out: string, all: readonly ScreenshotModule[], results: readonly CaptureResult[], only: string): CaptureResult[] {
  const index = join(out, 'index.json');
  if (!existsSync(index)) return [...results];
  const previous = JSON.parse(readFileSync(index, 'utf8')) as PreviousIndex;
  const merged: CaptureResult[] = [];
  for (const mod of all) {
    for (const page of mod.pages) {
      const current = results.find((r) => r.module === mod.module && r.page.id === page.id);
      if (current) { merged.push(current); continue; }
      if (mod.module === only) continue;
      const old = previous.modules.find((m) => m.module === mod.module)?.pages.find((p) => p.id === page.id);
      const file = mod.module + '/' + page.id + '.png';
      const available = old?.status === 'captured' && existsSync(join(out, file));
      merged.push({
        module: mod.module, moduleLabel: mod.label, page, file,
        status: available ? 'captured' : 'missing',
        ...(available ? {} : { reason: old?.reason ?? 'pas encore capturée' }),
      });
    }
  }
  return merged;
}

export const publishGallery = (input: {
  staging: string;
  out: string;
  results: readonly CaptureResult[];
  all: readonly ScreenshotModule[];
  only?: string;
}) => Effect.sync(() => {
  const { staging, out, all, only } = input;
  mkdirSync(out, { recursive: true });
  const results = only ? mergePrevious(out, all, input.results, only) : [...input.results];
  const expected = new Set(results.filter((r) => r.status === 'captured').map((r) => r.file));
  for (const r of input.results) {
    if (r.status !== 'captured') continue;
    writeStable(join(out, r.file), readFileSync(join(staging, r.file)));
  }
  for (const dir of readdirSync(out, { withFileTypes: true })) {
    if (!dir.isDirectory() || (only && dir.name !== only)) continue;
    const folder = join(out, dir.name);
    for (const name of readdirSync(folder)) {
      const relative = dir.name + '/' + name;
      if (name.endsWith('.png') && !expected.has(relative)) rmSync(join(folder, name));
    }
    if (readdirSync(folder).length === 0) rmSync(folder, { recursive: true });
  }
  const { md, json } = renderIndex(results, all);
  writeStable(join(out, 'README.md'), md);
  writeStable(join(out, 'index.json'), JSON.stringify(json, null, 2) + String.fromCharCode(10));
  return results;
});

/** Copie de prévisualisation : conserve le fichier source. */
export function copyGalleryFile(from: string, to: string): void {
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
}
