/**
 * Artefacts de planification dérivés du registre (H10) : `docs/cron.md`, `vercel.json` (crons),
 * `deploy/cron/crontab` et les minuteries systemd. Rendu pur (testé) ; écrit par `pnpm cron:generate`.
 */
import { cronPath, listCronJobs, type CronJobDefinition } from "./registry";
import "./jobs";

const GENERATED = "Généré par `pnpm cron:generate` depuis src/core/scheduling/jobs.ts — ne pas éditer à la main.";
const DOW: Record<string, string> = { "0": "Sun", "1": "Mon", "2": "Tue", "3": "Wed", "4": "Thu", "5": "Fri", "6": "Sat", "7": "Sun" };

function calendarField(field: string): string {
  if (field === "*") return "*";
  const step = /^\*\/(\d+)$/.exec(field);
  if (step) return `00/${step[1]!.padStart(2, "0")}`;
  return field.split(",").map((v) => v.replace(/\d+/g, (n) => n.padStart(2, "0")).replace("-", "..")).join(",");
}

/** Expression cron UTC (5 champs, jour du mois et mois `*`) → `OnCalendar` systemd. */
export function toOnCalendar(schedule: string): string {
  const [minute, hour, dom, month, dow] = schedule.trim().split(/\s+/) as [string, string, string, string, string];
  if (dom !== "*" || month !== "*") throw new Error(`[scheduling] conversion systemd non prise en charge : ${schedule}`);
  const days = dow === "*" ? "" : `${dow.split(",").map((d) => d.split("-").map((x) => DOW[x] ?? x).join("..")).join(",")} `;
  return `${days}*-*-* ${calendarField(hour)}:${calendarField(minute)}:00 UTC`;
}

/** Fréquence lisible (fr). */
export function describeSchedule(schedule: string): string {
  const [minute, hour, , , dow] = schedule.split(/\s+/) as [string, string, string, string, string];
  const days = dow === "*" ? "" : dow === "1-5" ? ", du lundi au vendredi" : dow === "0" ? ", le dimanche" : `, jours ${dow}`;
  if (minute === "*" && hour === "*") return "chaque minute";
  if (minute.startsWith("*/") && hour === "*") return `toutes les ${minute.slice(2)} minutes${days}`;
  if (hour === "*") return `chaque heure à :${minute.padStart(2, "0")}${days}`;
  return `chaque jour à ${hour.padStart(2, "0")}:${minute.padStart(2, "0")} UTC${days}`;
}

const row = (j: CronJobDefinition) => `| \`${j.key}\` | \`${cronPath(j.key)}\` | \`${j.schedule}\` | ${describeSchedule(j.schedule)} | ${j.module} | ${j.ops ? "continue" : "en pause"} | ${j.maxDurationSeconds ?? 300} s | ${j.description.fr} |`;

export function renderCronDoc(jobs = listCronJobs()): string {
  return `# Tâches planifiées (crons)

> ${GENERATED}

Chaque tâche est une route \`POST\` (et \`GET\`, pour Vercel Cron) sous \`/api/cron/*\`, authentifiée par
\`Authorization: Bearer $CRON_SECRET\`. Le socle (\`cronRoute\`, \`src/core/scheduling/server/run.ts\`) :

- prend un **verrou consultatif Postgres** par tâche (\`pg_try_advisory_lock(${"7261"}, clé)\`) : deux ticks qui se
  chevauchent ou deux réplicas ne lancent jamais le même travail ; le second répond \`200 {"skipped":"locked"}\` ;
- journalise chaque exécution dans \`cron_runs\` (début, fin, durée, issue, \`requestId\`, résumé) ; visible dans
  **Administration → Exploitation** ; purge par le ménage (\`retention.cronRunsDays\`) ;
- met en **pause** les tâches métier pendant la maintenance ; les tâches d'exploitation continuent.

Les fréquences sont en **UTC**. Les tâches « à l'heure de chaque organisation » (banque, réassort, sauvegarde)
tournent souvent et décident elles-mêmes selon le fuseau réglé.

| Tâche | Route | Cron (UTC) | Fréquence | Module | Maintenance | Durée max | Rôle |
| --- | --- | --- | --- | --- | --- | --- | --- |
${jobs.map(row).join("\n")}

## Déclencheurs

- **Vercel** : \`vercel.json\` (racine) contient la section \`crons\` ; définir \`CRON_SECRET\` dans le projet
  (Vercel l'envoie en \`Authorization: Bearer\`). Les fréquences infra-horaires exigent un plan Pro.
- **VPS / Docker** : \`deploy/cron/crontab\` (cron système) ou \`deploy/cron/systemd/\` (minuteries) ; renseigner
  \`POLYWEB_URL\` et \`CRON_SECRET\` dans \`/etc/polyweb/cron.env\` (droits 600).
- Lancement manuel : \`curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" "$POLYWEB_URL/api/cron/<tâche>"\`.

## Ajouter une tâche

1. Créer \`src/pages/api/cron/<clé>.ts\` avec \`export const POST = cronRoute("<clé>", () => …)\` et
   \`export const GET = POST\`.
2. La déclarer dans \`src/core/scheduling/jobs.ts\` (fréquence, module, description fr/en, \`ops\` si elle doit
   tourner pendant la maintenance).
3. \`pnpm cron:generate\` (ce fichier, \`vercel.json\`, crontab, systemd). Le test
   \`tests/unit/hardening/scheduling.test.ts\` échoue si une route n'est pas déclarée ou si les fichiers générés
   ne sont pas à jour.
`;
}

export function renderVercelJson(jobs = listCronJobs()): string {
  return `${JSON.stringify({ $schema: "https://openapi.vercel.sh/vercel.json", crons: jobs.map((j) => ({ path: cronPath(j.key), schedule: j.schedule })) }, null, 2)}\n`;
}

export function renderCrontab(jobs = listCronJobs()): string {
  const lines = jobs.map((j) => `${j.schedule.padEnd(15)} polyweb  /usr/local/bin/polyweb-cron ${j.key}`);
  return `# ${GENERATED}
# Installer : cp deploy/cron/crontab /etc/cron.d/polyweb && cp deploy/cron/polyweb-cron /usr/local/bin/ && chmod 755 /usr/local/bin/polyweb-cron
# Variables : /etc/polyweb/cron.env (POLYWEB_URL, CRON_SECRET), droits 600, propriétaire polyweb.
CRON_TZ=UTC
SHELL=/bin/sh
${lines.join("\n")}
`;
}

export const CRON_RUNNER = `#!/bin/sh
# ${GENERATED}
# Usage : polyweb-cron <tâche> — appelle POST $POLYWEB_URL/api/cron/<tâche> avec le secret.
set -eu
[ -r /etc/polyweb/cron.env ] && . /etc/polyweb/cron.env
: "\${POLYWEB_URL:?POLYWEB_URL manquant}" "\${CRON_SECRET:?CRON_SECRET manquant}"
exec curl -fsS --max-time 3600 -X POST -H "Authorization: Bearer $CRON_SECRET" "$POLYWEB_URL/api/cron/$1" -o /dev/null
`;

export const SYSTEMD_SERVICE = `# ${GENERATED}
[Unit]
Description=Polyweb — tâche planifiée %i
After=network-online.target

[Service]
Type=oneshot
User=polyweb
ExecStart=/usr/local/bin/polyweb-cron %i
`;

export const renderTimer = (j: CronJobDefinition) => `# ${GENERATED}
[Unit]
Description=Polyweb — ${j.key} (${describeSchedule(j.schedule)})

[Timer]
OnCalendar=${toOnCalendar(j.schedule)}
Unit=polyweb-cron@${j.key}.service
AccuracySec=1s

[Install]
WantedBy=timers.target
`;

/** Tous les fichiers générés, chemin relatif → contenu. */
export function cronArtifacts(): Record<string, string> {
  const jobs = listCronJobs();
  const files: Record<string, string> = {
    "docs/cron.md": renderCronDoc(jobs),
    "vercel.json": renderVercelJson(jobs),
    "deploy/cron/crontab": renderCrontab(jobs),
    "deploy/cron/polyweb-cron": CRON_RUNNER,
    "deploy/cron/systemd/polyweb-cron@.service": SYSTEMD_SERVICE,
  };
  for (const j of jobs) files[`deploy/cron/systemd/polyweb-cron-${j.key}.timer`] = renderTimer(j);
  return files;
}
