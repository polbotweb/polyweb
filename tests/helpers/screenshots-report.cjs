/** Pont entre le flux de rapports CommonJS et le générateur Effect. */
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '../..');

function generateFromReports(args, root = ROOT) {
  if (!args.includes('--screenshots')) return null;
  const forwarded = args.filter((a) =>
    a === '--skip-build' || a === '--require-complete' ||
    a.startsWith('--base-url=') || a.startsWith('--module=') ||
    a.startsWith('--out=') || a.startsWith('--summary='));
  const tsx = path.join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  const result = spawnSync(process.execPath, [
    tsx, path.join(root, 'scripts', 'screenshots', 'generate.ts'),
    ...forwarded, '--informational',
  ], { cwd: root, stdio: root === ROOT ? 'inherit' : 'pipe', env: process.env });
  if (result.error || result.status !== 0) {
    console.log('[screenshots] information : génération non terminée.');
    return { generated: false };
  }
  return { generated: true };
}

function readScreenshotsInfo(reportsDir) {
  try {
    const file = path.join(reportsDir, 'screenshots-report.json');
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!data || !Number.isInteger(data.captured) || !Number.isInteger(data.missing) || !Number.isInteger(data.total)) return null;
    return { informational: true, captured: data.captured, missing: data.missing, total: data.total, ...(data.note ? { note: String(data.note) } : {}) };
  } catch {
    return null;
  }
}

module.exports = { generateFromReports, readScreenshotsInfo };
