/** pnpm cron:generate [--check] — écrit (ou vérifie) docs/cron.md, vercel.json, crontab et minuteries systemd. */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { cronArtifacts } from "../artifacts";

const root = process.cwd();
const files = cronArtifacts();
const check = process.argv.includes("--check");
const stale: string[] = [];
for (const [rel, content] of Object.entries(files)) {
  const abs = join(root, rel);
  const current = (() => {
    try { return readFileSync(abs, "utf8"); } catch { return null; }
  })();
  if (current === content) continue;
  stale.push(rel);
  if (check) continue;
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content, { mode: rel.endsWith("polyweb-cron") ? 0o755 : 0o644 });
}
// Minuteries orphelines (tâche retirée du registre).
const timers = join(root, "deploy/cron/systemd");
if (existsSync(timers)) for (const f of readdirSync(timers)) {
  const rel = `deploy/cron/systemd/${f}`;
  if (!(rel in files)) { stale.push(rel); if (!check) rmSync(join(timers, f)); }
}
if (check && stale.length) {
  console.error(`[cron:generate] fichiers à régénérer : ${stale.join(", ")}`);
  process.exit(1);
}
console.log(check ? "[cron:generate] à jour." : `[cron:generate] ${stale.length} fichier(s) écrit(s).`);
